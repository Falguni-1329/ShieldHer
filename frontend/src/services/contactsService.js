/**
 * contactsService.js — SheildHer Emergency Contacts Service
 *
 * Offline-first contacts management with local caching via IndexedDB.
 * Reads from cache first, syncs with server when online.
 *
 * Features:
 *   - CRUD operations for emergency contacts
 *   - IndexedDB local cache for offline access
 *   - Auto-sync with backend when connection is restored
 *   - Maximum 5 emergency contacts (SheildHer policy)
 */

import { contacts as contactsApi } from './api.js';

const DB_NAME    = 'sheildher_contacts';
const DB_VERSION = 1;
const STORE_NAME = 'contacts';
const MAX_CONTACTS = 5;

let _db = null;
let _syncPending = false;

// ─── IndexedDB Setup ────────────────────────────────────────────────────────

/**
 * Open or create the IndexedDB database.
 */
async function getDB() {
  if (_db) return _db;

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('name', 'name', { unique: false });
        store.createIndex('phone', 'phone', { unique: false });
      }
    };

    request.onsuccess = (event) => {
      _db = event.target.result;
      resolve(_db);
    };

    request.onerror = () => {
      console.warn('[Contacts] IndexedDB not available, falling back to localStorage');
      reject(request.error);
    };
  });
}

// ─── Local CRUD (IndexedDB) ─────────────────────────────────────────────────

async function _localGetAll() {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror   = () => resolve([]);
    });
  } catch {
    // Fallback to localStorage
    try {
      return JSON.parse(localStorage.getItem('sheildher_contacts') || '[]');
    } catch {
      return [];
    }
  }
}

async function _localPut(contact) {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(contact);
      tx.oncomplete = () => resolve();
      tx.onerror    = () => reject(tx.error);
    });
  } catch {
    // Fallback
    const contacts = await _localGetAll();
    const idx = contacts.findIndex(c => c.id === contact.id);
    if (idx >= 0) contacts[idx] = contact;
    else contacts.push(contact);
    localStorage.setItem('sheildher_contacts', JSON.stringify(contacts));
  }
}

async function _localDelete(id) {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror    = () => reject(tx.error);
    });
  } catch {
    const contacts = await _localGetAll();
    const filtered = contacts.filter(c => c.id !== id);
    localStorage.setItem('sheildher_contacts', JSON.stringify(filtered));
  }
}

async function _localClear() {
  try {
    const db = await getDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror    = () => resolve();
    });
  } catch {
    localStorage.removeItem('sheildher_contacts');
  }
}

// ─── Public API ─────────────────────────────────────────────────────────────

/**
 * Get all emergency contacts (cache-first, server-sync in background).
 * @returns {Promise<Array<{id: string, name: string, phone: string}>>}
 */
export async function getContacts() {
  // 1. Read from local cache immediately
  let cached = await _localGetAll();

  // 2. Try to sync with server in background
  if (navigator.onLine) {
    try {
      const serverContacts = await contactsApi.list();
      const contacts = serverContacts.contacts || serverContacts || [];

      // Update local cache with server data
      await _localClear();
      for (const c of contacts) {
        await _localPut(c);
      }

      return contacts;
    } catch (err) {
      console.warn('[Contacts] Server sync failed, using cache:', err.message);
    }
  }

  return cached;
}

/**
 * Add a new emergency contact.
 * @param {string} name  — Contact display name
 * @param {string} phone — Phone number (with country code)
 * @returns {Promise<object>} The created contact
 * @throws {Error} If max contacts limit reached
 */
export async function addContact(name, phone) {
  // Validate
  if (!name?.trim()) throw new Error('Contact name is required');
  if (!phone?.trim()) throw new Error('Phone number is required');

  const existing = await _localGetAll();
  if (existing.length >= MAX_CONTACTS) {
    throw new Error(`Maximum ${MAX_CONTACTS} emergency contacts allowed. Remove one first.`);
  }

  // Check for duplicates
  const phoneClean = phone.replace(/\s+/g, '');
  if (existing.some(c => c.phone.replace(/\s+/g, '') === phoneClean)) {
    throw new Error('This phone number is already in your emergency contacts.');
  }

  // Try server first
  let contact;
  if (navigator.onLine) {
    try {
      const result = await contactsApi.add(name.trim(), phone.trim());
      contact = result.contact || result;
    } catch (err) {
      console.warn('[Contacts] Server add failed, saving locally:', err.message);
      contact = {
        id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        name: name.trim(),
        phone: phone.trim(),
        _pendingSync: true, // flag for later sync
      };
    }
  } else {
    contact = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim(),
      phone: phone.trim(),
      _pendingSync: true,
    };
  }

  await _localPut(contact);
  _schedulePendingSync();

  return contact;
}

/**
 * Remove an emergency contact by ID.
 * @param {string} id — Contact ID
 */
export async function removeContact(id) {
  if (!id) throw new Error('Contact ID is required');

  // Remove from server if online
  if (navigator.onLine && !id.startsWith('local_')) {
    try {
      await contactsApi.remove(id);
    } catch (err) {
      console.warn('[Contacts] Server remove failed:', err.message);
    }
  }

  // Always remove locally
  await _localDelete(id);
}

/**
 * Get the count of contacts.
 */
export async function getContactCount() {
  const contacts = await _localGetAll();
  return contacts.length;
}

/**
 * Get contacts for SOS dispatch (just the essential data).
 * @returns {Promise<Array<{name: string, phone: string}>>}
 */
export async function getSOSContacts() {
  const contacts = await _localGetAll();
  return contacts.map(({ name, phone }) => ({ name, phone }));
}

// ─── Background Sync ────────────────────────────────────────────────────────

function _schedulePendingSync() {
  if (_syncPending) return;
  _syncPending = true;

  // Try to sync pending contacts when we're online
  const handler = async () => {
    if (!navigator.onLine) return;

    const contacts = await _localGetAll();
    const pending = contacts.filter(c => c._pendingSync);

    for (const c of pending) {
      try {
        const result = await contactsApi.add(c.name, c.phone);
        const serverContact = result.contact || result;

        // Replace local entry with server entry
        await _localDelete(c.id);
        await _localPut(serverContact);
      } catch (err) {
        console.warn('[Contacts] Sync failed for:', c.name, err.message);
      }
    }

    _syncPending = false;
    window.removeEventListener('online', handler);
  };

  if (navigator.onLine) {
    setTimeout(handler, 1000);
  } else {
    window.addEventListener('online', handler, { once: true });
  }
}

// ─── Online/Offline listener ────────────────────────────────────────────────

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.log('[Contacts] Back online — syncing...');
    _schedulePendingSync();
  });
}
