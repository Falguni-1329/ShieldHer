import React, { useState, useEffect, useCallback } from "react";
import { Plus, Trash2, Phone, User, Shield, AlertTriangle, Check, X, Loader } from "lucide-react";

/**
 * ContactsSetup — Emergency Contacts Management Component
 *
 * Add/remove emergency contacts with:
 *   - Input validation (name + phone)
 *   - Max 5 contacts limit
 *   - Confirmation dialog before removal
 *   - Offline-capable via contactsService
 *   - Clean consent/privacy notice for notification permissions
 *
 * Props:
 *   contacts        — array of { id, name, phone }
 *   onAdd           — callback (name, phone) => Promise<void>
 *   onRemove        — callback (id) => Promise<void>
 *   onRefresh       — callback () => void  (refresh contacts list)
 *   maxContacts     — maximum allowed (default 5)
 *   loading         — whether data is loading
 */

const T = {
  maroon: "#7A1F2B",
  maroonDeep: "#5C1620",
  maroonSoft: "#F7E9EA",
  ink: "#241315",
  slate: "#7A6B6C",
  line: "#EEDCDC",
  gold: "#C99A3E",
  ok: "#2F7D5C",
};

export default function ContactsSetup({
  contacts = [],
  onAdd,
  onRemove,
  onRefresh,
  maxContacts = 5,
  loading = false,
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null); // contact id
  const [showForm, setShowForm] = useState(false);

  const canAdd = contacts.length < maxContacts;

  // Clear messages after 3s
  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => { setError(""); setSuccess(""); }, 3000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  const handleAdd = useCallback(async () => {
    setError("");
    setSuccess("");

    // Validation
    const trimName = name.trim();
    const trimPhone = phone.trim();

    if (!trimName) { setError("Please enter a contact name"); return; }
    if (trimName.length < 2) { setError("Name must be at least 2 characters"); return; }
    if (!trimPhone) { setError("Please enter a phone number"); return; }
    if (!/^[+\d][\d\s\-()]{6,18}$/.test(trimPhone)) {
      setError("Please enter a valid phone number (e.g., +91 98765 43210)");
      return;
    }

    setAdding(true);
    try {
      await onAdd?.(trimName, trimPhone);
      setName("");
      setPhone("");
      setShowForm(false);
      setSuccess(`${trimName} added to emergency contacts`);
      onRefresh?.();
    } catch (err) {
      setError(err.message || "Failed to add contact");
    } finally {
      setAdding(false);
    }
  }, [name, phone, onAdd, onRefresh]);

  const handleRemove = useCallback(async (id) => {
    try {
      await onRemove?.(id);
      setConfirmDelete(null);
      setSuccess("Contact removed");
      onRefresh?.();
    } catch (err) {
      setError(err.message || "Failed to remove contact");
    }
  }, [onRemove, onRefresh]);

  return (
    <div style={{
      background: "#fff",
      borderRadius: "16px",
      padding: "20px",
      boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
      fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
    }}>
      {/* Header */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: "16px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{
            width: "40px",
            height: "40px",
            borderRadius: "12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: `linear-gradient(135deg, ${T.maroon}, ${T.maroonDeep})`,
            color: "#fff",
          }}>
            <Phone size={20} />
          </div>
          <div>
            <div style={{ fontSize: "15px", fontWeight: 700, color: T.ink }}>
              Emergency Contacts
            </div>
            <div style={{ fontSize: "12px", color: T.slate }}>
              {contacts.length}/{maxContacts} contacts configured
            </div>
          </div>
        </div>

        {canAdd && (
          <button
            onClick={() => setShowForm(!showForm)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "4px",
              padding: "6px 12px",
              borderRadius: "10px",
              border: `1.5px solid ${T.maroon}`,
              background: showForm ? T.maroon : "transparent",
              color: showForm ? "#fff" : T.maroon,
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.2s ease",
            }}
          >
            {showForm ? <X size={14} /> : <Plus size={14} />}
            {showForm ? "Close" : "Add"}
          </button>
        )}
      </div>

      {/* Messages */}
      {error && (
        <div style={{
          padding: "8px 12px",
          borderRadius: "8px",
          background: "#fef2f2",
          border: "1px solid #fee2e2",
          color: "#dc2626",
          fontSize: "12px",
          marginBottom: "12px",
          display: "flex",
          alignItems: "center",
          gap: "6px",
        }}>
          <AlertTriangle size={14} />
          {error}
        </div>
      )}

      {success && (
        <div style={{
          padding: "8px 12px",
          borderRadius: "8px",
          background: "#f0fdf4",
          border: "1px solid #dcfce7",
          color: T.ok,
          fontSize: "12px",
          marginBottom: "12px",
          display: "flex",
          alignItems: "center",
          gap: "6px",
        }}>
          <Check size={14} />
          {success}
        </div>
      )}

      {/* Add Contact Form */}
      {showForm && (
        <div style={{
          padding: "14px",
          borderRadius: "12px",
          background: T.maroonSoft,
          marginBottom: "14px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}>
          <input
            id="newContactName"
            name="newContactName"
            type="text"
            placeholder="Contact Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            style={{
              padding: "10px 12px",
              borderRadius: "8px",
              border: `1px solid ${T.line}`,
              fontSize: "14px",
              outline: "none",
              fontFamily: "inherit",
              transition: "border-color 0.2s",
            }}
            onFocus={(e) => e.target.style.borderColor = T.maroon}
            onBlur={(e) => e.target.style.borderColor = T.line}
          />
          <input
            id="newContactPhone"
            name="newContactPhone"
            type="tel"
            placeholder="Phone Number (e.g., +91 98765 43210)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={20}
            style={{
              padding: "10px 12px",
              borderRadius: "8px",
              border: `1px solid ${T.line}`,
              fontSize: "14px",
              outline: "none",
              fontFamily: "inherit",
              transition: "border-color 0.2s",
            }}
            onFocus={(e) => e.target.style.borderColor = T.maroon}
            onBlur={(e) => e.target.style.borderColor = T.line}
          />
          <button
            onClick={handleAdd}
            disabled={adding}
            style={{
              padding: "10px",
              borderRadius: "8px",
              border: "none",
              background: `linear-gradient(135deg, ${T.maroon}, ${T.maroonDeep})`,
              color: "#fff",
              fontSize: "14px",
              fontWeight: 600,
              cursor: adding ? "wait" : "pointer",
              opacity: adding ? 0.7 : 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              transition: "opacity 0.2s",
            }}
          >
            {adding ? <Loader size={16} style={{ animation: "spin 1s linear infinite" }} /> : <Plus size={16} />}
            {adding ? "Adding..." : "Add Emergency Contact"}
          </button>
        </div>
      )}

      {/* Contacts List */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "20px", color: T.slate, fontSize: "13px" }}>
          <Loader size={20} style={{ animation: "spin 1s linear infinite", marginBottom: "8px" }} />
          <div>Loading contacts...</div>
        </div>
      ) : contacts.length === 0 ? (
        <div style={{
          textAlign: "center",
          padding: "24px 16px",
          color: T.slate,
          fontSize: "13px",
          lineHeight: 1.5,
        }}>
          <Shield size={28} style={{ opacity: 0.3, marginBottom: "8px" }} />
          <div style={{ fontWeight: 600, color: T.ink, marginBottom: "4px" }}>
            No emergency contacts yet
          </div>
          <div>
            Add up to {maxContacts} trusted contacts who will be notified
            during an SOS emergency with your live location.
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {contacts.map((contact) => (
            <div
              key={contact.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 12px",
                borderRadius: "10px",
                background: confirmDelete === contact.id ? "#fef2f2" : "#f9fafb",
                border: confirmDelete === contact.id ? "1px solid #fee2e2" : "1px solid transparent",
                transition: "all 0.2s ease",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${T.maroon}30, ${T.maroonDeep}20)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: T.maroon,
                }}>
                  <User size={16} />
                </div>
                <div>
                  <div style={{ fontSize: "14px", fontWeight: 600, color: T.ink }}>
                    {contact.name}
                  </div>
                  <div style={{ fontSize: "12px", color: T.slate }}>
                    {contact.phone}
                  </div>
                </div>
              </div>

              {/* Delete / Confirm */}
              {confirmDelete === contact.id ? (
                <div style={{ display: "flex", gap: "4px" }}>
                  <button
                    onClick={() => handleRemove(contact.id)}
                    style={{
                      padding: "5px 10px",
                      borderRadius: "6px",
                      border: "none",
                      background: "#dc2626",
                      color: "#fff",
                      fontSize: "11px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Remove
                  </button>
                  <button
                    onClick={() => setConfirmDelete(null)}
                    style={{
                      padding: "5px 10px",
                      borderRadius: "6px",
                      border: "1px solid #d1d5db",
                      background: "#fff",
                      color: T.slate,
                      fontSize: "11px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDelete(contact.id)}
                  style={{
                    padding: "6px",
                    borderRadius: "8px",
                    border: "none",
                    background: "transparent",
                    color: T.slate,
                    cursor: "pointer",
                    transition: "color 0.2s",
                  }}
                  onMouseOver={(e) => e.currentTarget.style.color = "#dc2626"}
                  onMouseOut={(e) => e.currentTarget.style.color = T.slate}
                  aria-label={`Remove ${contact.name}`}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Privacy notice */}
      <div style={{
        marginTop: "14px",
        padding: "10px 12px",
        borderRadius: "8px",
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        fontSize: "11px",
        color: "#64748b",
        lineHeight: 1.5,
      }}>
        🔒 Your contacts are stored securely and only used during SOS emergencies.
        They will receive your GPS location and an emergency alert message.
        {contacts.some(c => c._pendingSync) && (
          <span style={{ color: T.gold, fontWeight: 600 }}>
            {" "}⏳ Some contacts are pending sync (will sync when online).
          </span>
        )}
      </div>
    </div>
  );
}
