package com.sheildher.ui

import android.os.Bundle
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import com.sheildher.R
import com.sheildher.SheildHerApp
import com.sheildher.data.EmergencyContact

/**
 * Contacts setup screen.
 * Allows the user to add, view, and remove up to 3 emergency contacts.
 * Reads and writes to PreferencesRepo (local SharedPreferences + Gson).
 */
class ContactsSetupActivity : AppCompatActivity() {

    private lateinit var etName: EditText
    private lateinit var etPhone: EditText
    private lateinit var btnAdd: Button
    private lateinit var recyclerView: RecyclerView
    private val adapter = ContactAdapter()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_contacts_setup)

        etName       = findViewById(R.id.etContactName)
        etPhone      = findViewById(R.id.etContactPhone)
        btnAdd       = findViewById(R.id.btnAddContact)
        recyclerView = findViewById(R.id.rvContacts)

        recyclerView.layoutManager = LinearLayoutManager(this)
        recyclerView.adapter = adapter

        refreshList()

        btnAdd.setOnClickListener {
            val name  = etName.text.toString().trim()
            val phone = etPhone.text.toString().trim()
            if (name.isBlank() || phone.isBlank()) {
                Toast.makeText(this, "Enter both name and phone number.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            val contact = EmergencyContact(name = name, phoneNumber = phone)
            val added   = SheildHerApp.instance.prefsRepo.addEmergencyContact(contact)
            if (added) {
                etName.text.clear()
                etPhone.text.clear()
                refreshList()
                Toast.makeText(this, "Contact '$name' added.", Toast.LENGTH_SHORT).show()
            } else {
                Toast.makeText(this, "Maximum 3 emergency contacts allowed.", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun refreshList() {
        adapter.setData(SheildHerApp.instance.prefsRepo.getEmergencyContacts())
    }

    inner class ContactAdapter : RecyclerView.Adapter<ContactAdapter.VH>() {
        private val items = mutableListOf<EmergencyContact>()

        fun setData(contacts: List<EmergencyContact>) {
            items.clear(); items.addAll(contacts)
            notifyDataSetChanged()
        }

        inner class VH(view: View) : RecyclerView.ViewHolder(view) {
            val tvName : TextView = view.findViewById(R.id.tvContactName)
            val tvPhone: TextView = view.findViewById(R.id.tvContactPhone)
            val btnDel : Button   = view.findViewById(R.id.btnDeleteContact)
        }

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
            val view = LayoutInflater.from(parent.context)
                .inflate(R.layout.item_contact, parent, false)
            return VH(view)
        }

        override fun onBindViewHolder(holder: VH, position: Int) {
            val contact = items[position]
            holder.tvName.text  = contact.name
            holder.tvPhone.text = contact.phoneNumber
            holder.btnDel.setOnClickListener {
                SheildHerApp.instance.prefsRepo.removeEmergencyContact(position)
                refreshList()
            }
        }

        override fun getItemCount() = items.size
    }
}
