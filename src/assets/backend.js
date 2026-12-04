/* Firebase connection shared by the public site (form submissions) and the admin panel. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getFirestore, collection, addDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

/* Web config is public by design: access is enforced by firestore.rules. */
export const firebaseConfig = {
  apiKey: 'AIzaSyAbncpSMNKdo6wX0Rf0XkSGFD9yqr0UDmo',
  authDomain: 'free-8aeab.firebaseapp.com',
  projectId: 'free-8aeab',
  storageBucket: 'free-8aeab.firebasestorage.app',
  messagingSenderId: '633680569166',
  appId: '1:633680569166:web:f61156d3a5beb095f0f41f'
};
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

/* Max lengths mirror firestore.rules so a long entry is trimmed instead of rejected. */
const MAX = { name: 120, company: 160, email: 200, device: 160, tdp: 20, inlet: 20, flow: 20, qty: 40, fileName: 260, notes: 4000, phone: 40, topic: 60, message: 4000 };
function clean(data, keys) {
  const out = {};
  keys.forEach(k => { out[k] = String(data[k] == null ? '' : data[k]).trim().slice(0, MAX[k] || 200); });
  return out;
}
function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

/** Upload Form Factor enquiry → queries/{id}. Resolves with the new document id. */
export async function saveQuery(data) {
  const doc = clean(data, ['name', 'company', 'email', 'device', 'tdp', 'inlet', 'flow', 'qty', 'fileName', 'notes']);
  const ref = await withTimeout(addDoc(collection(db, 'queries'), { ...doc, status: 'new', source: 'website', createdAt: serverTimestamp() }), 10000);
  return ref.id;
}

/** Contact Us message → contacts/{id}. Resolves with the new document id. */
export async function saveContact(data) {
  const doc = clean(data, ['name', 'company', 'email', 'phone', 'topic', 'message']);
  const ref = await withTimeout(addDoc(collection(db, 'contacts'), { ...doc, status: 'new', source: 'website', createdAt: serverTimestamp() }), 10000);
  return ref.id;
}
