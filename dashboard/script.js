// script.js (module)
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.25.0/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/9.25.0/firebase-auth.js";
import {
  getFirestore, collection, addDoc, onSnapshot, serverTimestamp,
  doc, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/9.25.0/firebase-firestore.js";
import {
  getStorage, ref as storageRef, uploadBytes, getDownloadURL
} from "https://www.gstatic.com/firebasejs/9.25.0/firebase-storage.js";

/*
  IMPORTANT: Replace the firebaseConfig below with your Firebase project config.
  Get this from Firebase Console -> Project settings -> SDK setup and config (Web).
*/
const firebaseConfig = {
  apiKey: "REPLACE_API_KEY",
  authDomain: "REPLACE_AUTH_DOMAIN",
  projectId: "REPLACE_PROJECT_ID",
  storageBucket: "REPLACE_STORAGE_BUCKET",
  messagingSenderId: "REPLACE_MESSAGING_SENDER_ID",
  appId: "REPLACE_APP_ID"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

/* DOM refs */
const authSection = document.getElementById("authSection");
const dashboard = document.getElementById("dashboard");
const loginBtn = document.getElementById("loginBtn");
const signupBtn = document.getElementById("signupBtn");
const logoutBtn = document.getElementById("logoutBtn");
const emailInput = document.getElementById("email");
const passInput = document.getElementById("password");
const userEmailSpan = document.getElementById("userEmail");

const addProductBtn = document.getElementById("addProductBtn");
const productsContainer = document.getElementById("productsContainer");
const ordersContainer = document.getElementById("ordersContainer");

/* + Add product elements */
const productName = document.getElementById("productName");
const productPrice = document.getElementById("productPrice");
const productImage = document.getElementById("productImage");

/* AUTH */
loginBtn.addEventListener("click", async () => {
  try {
    await signInWithEmailAndPassword(auth, emailInput.value.trim(), passInput.value);
  } catch (e) {
    alert("Login failed: " + e.message);
  }
});

/* Signup — use only to create first admin; remove later for security */
signupBtn.addEventListener("click", async () => {
  try {
    const email = emailInput.value.trim();
    const pwd = passInput.value;
    if (!email || !pwd) return alert("Enter email and password");
    await createUserWithEmailAndPassword(auth, email, pwd);
    alert("Admin user created. Login with credentials.");
  } catch (e) {
    alert("Signup error: " + e.message);
  }
});

logoutBtn.addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, user => {
  if (user) {
    authSection.style.display = "none";
    dashboard.style.display = "block";
    logoutBtn.style.display = "inline-block";
    userEmailSpan.style.display = "inline";
    userEmailSpan.textContent = user.email;
    startProductsListener();
    startOrdersListener();
  } else {
    authSection.style.display = "block";
    dashboard.style.display = "none";
    logoutBtn.style.display = "none";
    userEmailSpan.style.display = "none";
    // clear UI
    productsContainer.innerHTML = "";
    ordersContainer.innerHTML = "";
    if (typeof unsubscribeProducts === "function") unsubscribeProducts();
    if (typeof unsubscribeOrders === "function") unsubscribeOrders();
  }
});

/* Add Product */
addProductBtn.addEventListener("click", async () => {
  const name = productName.value.trim();
  const price = Number(productPrice.value);
  const file = productImage.files[0];
  if (!name || !price || !file) return alert("Please fill name, price and choose an image.");

  try {
    const path = `products/${Date.now()}_${file.name}`;
    const sRef = storageRef(storage, path);
    await uploadBytes(sRef, file);
    const url = await getDownloadURL(sRef);

    await addDoc(collection(db, "products"), {
      name, price, imageURL: url, createdAt: serverTimestamp()
    });

    productName.value = "";
    productPrice.value = "";
    productImage.value = "";
  } catch (e) {
    alert("Error adding product: " + e.message);
  }
});

/* Real-time products listener */
let unsubscribeProducts = null;
function startProductsListener() {
  const q = collection(db, "products");
  unsubscribeProducts = onSnapshot(q, snap => {
    productsContainer.innerHTML = "";
    snap.forEach(docSnap => {
      const id = docSnap.id;
      const d = docSnap.data();
      const el = renderProductItem(id, d);
      productsContainer.appendChild(el);
    });
  }, err => console.error("Products listener error:", err));
}

/* Render product item */
function renderProductItem(id, data) {
  const wrap = document.createElement("div");
  wrap.className = "item";

  const img = document.createElement("img");
  img.src = data.imageURL || "";
  wrap.appendChild(img);

  const info = document.createElement("div");
  info.className = "info";
  info.innerHTML = `
    <div><strong>${escapeHtml(data.name || "")}</strong></div>
    <div class="small">₹ ${data.price}</div>
    <div class="small">ID: ${id}</div>
  `;

  // actions column
  const actions = document.createElement("div");
  actions.className = "actions";

  // price input
  const priceInput = document.createElement("input");
  priceInput.type = "number";
  priceInput.placeholder = "New price";
  priceInput.style.width = "120px";
  priceInput.value = data.price;

  const updatePriceBtn = document.createElement("button");
  updatePriceBtn.textContent = "Update Price";
  updatePriceBtn.addEventListener("click", async () => {
    const v = Number(priceInput.value);
    if (!v) return alert("Enter valid price");
    await updateDoc(doc(db, "products", id), { price: v });
  });

  // replace image input + btn
  const imgInput = document.createElement("input");
  imgInput.type = "file";
  imgInput.accept = "image/*";

  const replaceBtn = document.createElement("button");
  replaceBtn.textContent = "Replace Image";
  replaceBtn.addEventListener("click", async () => {
    const f = imgInput.files[0];
    if (!f) return alert("Choose an image file first");
    const path = `products/${Date.now()}_${f.name}`;
    const sRef = storageRef(storage, path);
    await uploadBytes(sRef, f);
    const url = await getDownloadURL(sRef);
    await updateDoc(doc(db, "products", id), { imageURL: url });
  });

  // delete button
  const deleteBtn = document.createElement("button");
  deleteBtn.textContent = "Delete";
  deleteBtn.className = "danger";
  deleteBtn.addEventListener("click", async () => {
    if (!confirm("Delete this product?")) return;
    await deleteDoc(doc(db, "products", id));
  });

  actions.appendChild(priceInput);
  actions.appendChild(updatePriceBtn);
  actions.appendChild(imgInput);
  actions.appendChild(replaceBtn);
  actions.appendChild(deleteBtn);

  wrap.appendChild(info);
  wrap.appendChild(actions);
  return wrap;
}

/* Orders listener (COD orders placed to collection 'orders') */
let unsubscribeOrders = null;
function startOrdersListener() {
  const q = collection(db, "orders");
  unsubscribeOrders = onSnapshot(q, snap => {
    ordersContainer.innerHTML = "";
    snap.forEach(docSnap => {
      const id = docSnap.id;
      const d = docSnap.data();
      const el = renderOrderItem(id, d);
      ordersContainer.appendChild(el);
    });
  }, err => console.error("Orders listener error:", err));
}

function renderOrderItem(id, data) {
  const wrap = document.createElement("div");
  wrap.className = "item";

  const info = document.createElement("div");
  info.className = "info";
  const prod = data.product || {};
  const cust = data.customer || {};
  info.innerHTML = `
    <div><strong>${escapeHtml(prod.name || "Unknown product")}</strong> <span class="small">₹${prod.price || 0}</span></div>
    <div class="small"><b>Customer:</b> ${escapeHtml(cust.name || "")} — ${escapeHtml(cust.phone || "")}</div>
    <div class="small">${escapeHtml(cust.address || "")}</div>
    <div class="small"><b>Status:</b> ${escapeHtml(data.status || "Pending")}</div>
    <div class="small">Order ID: ${id}</div>
  `;

  const actions = document.createElement("div");
  actions.className = "actions";

  const markBtn = document.createElement("button");
  markBtn.textContent = "Mark Delivered";
  markBtn.addEventListener("click", async () => {
    await updateDoc(doc(db, "orders", id), { status: "Delivered" });
  });

  actions.appendChild(markBtn);
  wrap.appendChild(info);
  wrap.appendChild(actions);
  return wrap;
}

/* Escape html helper */
function escapeHtml(str){
  return String(str || "").replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
}
