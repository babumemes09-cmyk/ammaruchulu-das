/* ===========================
   Prototype: Amma ruchulu
   Features: cart remove, razorpay stub, auth (localStorage),
             firestore save order template, filters/images, tracking simulation
   Setup notes:
   - logo.png placed next to these files.
   - To use Razorpay live/test, create order on server and pass order id; below uses client-side sample.
   - To use Firestore, replace the firebaseConfig below with your project values.
   =========================== */

/* --------- SAMPLE DATA (menu with categories + images) ---------- */
const menuItems = [
  { id: 'm1', name: "Chicken Biryani", price: 200, cat: "Non-Veg", img: "https://i.imgur.com/1XqW6Tp.jpg" },
  { id: 'm2', name: "Veg Meals", price: 120, cat: "Veg", img: "https://i.imgur.com/0y0y0y0.jpg" },
  { id: 'm3', name: "Paneer Curry", price: 180, cat: "Veg", img: "https://i.imgur.com/8QfD2Zk.jpg" },
  { id: 'm4', name: "Chapati Combo", price: 90, cat: "Veg", img: "https://i.imgur.com/3R6b2qR.jpg" },
  { id: 'm5', name: "Idly & Sambar", price: 60, cat: "Veg", img: "https://i.imgur.com/4KX7g8Y.jpg" },
  { id: 'm6', name: "Fried Chicken (2 pcs)", price: 150, cat: "Non-Veg", img: "https://i.imgur.com/O7b6lGq.jpg" }
];

/* ---------- DOM references ---------- */
const menuGrid = document.getElementById('menuGrid');
const cartList = document.getElementById('cartList');
const subtotalEl = document.getElementById('subtotal');
const deliveryFeeEl = document.getElementById('deliveryFee');
const totalAmountEl = document.getElementById('totalAmount');
const payBtn = document.getElementById('payBtn');
const saveOrderBtn = document.getElementById('saveOrderBtn');
const localOrdersEl = document.getElementById('localOrders');
const categoryFilter = document.getElementById('categoryFilter');
const searchInput = document.getElementById('searchInput');

/* auth elements */
const loginForm = document.getElementById('loginForm');
const signupForm = document.getElementById('signupForm');
const showLogin = document.getElementById('showLogin');
const showSignup = document.getElementById('showSignup');
const currentUserEl = document.getElementById('currentUser');
const logoutBtn = document.getElementById('logoutBtn');

/* tracking */
const trackingSection = document.getElementById('trackingSection');
const trackOrderId = document.getElementById('trackOrderId');
const trackETA = document.getElementById('trackETA');
const statusTimeline = document.getElementById('statusTimeline');
const closeTracking = document.getElementById('closeTracking');

/* cart state */
let cart = []; // {itemId, qty}
const DELIVERY_FEE = 30;

/* ---------- FIRESTORE setup (compat) -----------
   Replace this config with your Firebase project values if you want saving to Firestore.
   If not using Firestore, leaving these placeholders is harmless.
--------------------------------------------------*/
const firebaseConfig = {
  apiKey: "REPLACE_WITH_YOUR_API_KEY",
  authDomain: "REPLACE",
  projectId: "REPLACE_PROJECT_ID",
  storageBucket: "REPLACE",
  messagingSenderId: "REPLACE",
  appId: "REPLACE_APP_ID"
};

let db = null;
try {
  if (firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('REPLACE')) {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    console.log('Firestore initialized.');
  } else {
    console.log('Firestore not initialized. Replace firebaseConfig to enable saving.');
  }
} catch (e) {
  console.warn('Firebase SDK error or blocked by CSP.', e);
}

/* ---------- Authentication (very simple client-side) ---------- */
function setCurrentUser(userObj) {
  if (userObj) {
    localStorage.setItem('amma_user', JSON.stringify(userObj));
    currentUserEl.textContent = userObj.name + ' (' + userObj.phone + ')';
    logoutBtn.style.display = 'inline-block';
  } else {
    localStorage.removeItem('amma_user');
    currentUserEl.textContent = 'None';
    logoutBtn.style.display = 'none';
  }
}
function getCurrentUser() {
  const s = localStorage.getItem('amma_user');
  return s ? JSON.parse(s) : null;
}
/* Signup/login store users in localStorage for prototype only */
function saveUserToStore(user) {
  const users = JSON.parse(localStorage.getItem('amma_users') || '[]');
  users.push(user);
  localStorage.setItem('amma_users', JSON.stringify(users));
}
function findUser(phone, pass) {
  const users = JSON.parse(localStorage.getItem('amma_users') || '[]');
  return users.find(u => u.phone === phone && u.password === pass);
}

showLogin.addEventListener('click', () => {
  showLogin.classList.add('active'); showSignup.classList.remove('active');
  loginForm.classList.remove('hidden'); signupForm.classList.add('hidden');
});
showSignup.addEventListener('click', () => {
  showSignup.classList.add('active'); showLogin.classList.remove('active');
  signupForm.classList.remove('hidden'); loginForm.classList.add('hidden');
});

signupForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('signupName').value.trim();
  const phone = document.getElementById('signupPhone').value.trim();
  const password = document.getElementById('signupPass').value;
  if (!name || !phone || !password) return alert('Provide all fields.');
  saveUserToStore({ name, phone, password });
  setCurrentUser({ name, phone });
  alert('Account created and logged in.');
  signupForm.reset();
});

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const phone = document.getElementById('loginPhone').value.trim();
  const password = document.getElementById('loginPass').value;
  const user = findUser(phone, password);
  if (!user) return alert('User not found or wrong password.');
  setCurrentUser({ name: user.name, phone: user.phone });
  alert('Login successful.');
  loginForm.reset();
});

logoutBtn.addEventListener('click', () => {
  setCurrentUser(null);
});

/* initialize current user on load */
setCurrentUser(getCurrentUser());

/* ---------- Menu rendering, filters, search ---------- */
function populateCategoryFilter() {
  const cats = Array.from(new Set(menuItems.map(m => m.cat)));
  cats.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c; opt.textContent = c;
    categoryFilter.appendChild(opt);
  });
}
function renderMenu(filter = 'all', q = '') {
  menuGrid.innerHTML = '';
  const ql = q.trim().toLowerCase();
  const list = menuItems.filter(m => {
    if (filter !== 'all' && m.cat !== filter) return false;
    if (ql && !m.name.toLowerCase().includes(ql)) return false;
    return true;
  });
  list.forEach(item => {
    const card = document.createElement('div'); card.className = 'item-card';
    card.innerHTML = `
      <img src="${item.img}" alt="${item.name}" onerror="this.style.opacity=0.85">
      <h4>${item.name}</h4>
      <p class="muted">${item.cat}</p>
      <div class="price">₹${item.price}</div>
      <div class="actions">
        <button class="btn" data-id="${item.id}" onclick="decreaseQ('${item.id}')">-</button>
        <div class="qty" id="qty-${item.id}">0</div>
        <button class="btn" data-id="${item.id}" onclick="increaseQ('${item.id}')">+</button>
        <button class="btn primary" onclick="addToCart('${item.id}')">Add</button>
      </div>
    `;
    menuGrid.appendChild(card);
  });
}

/* quantity helpers (UI only) */
function getQtyUI(itemId) {
  const el = document.getElementById('qty-' + itemId);
  return el;
}
function increaseQ(itemId) {
  const el = getQtyUI(itemId);
  let v = parseInt(el.textContent || '0', 10);
  el.textContent = ++v;
}
function decreaseQ(itemId) {
  const el = getQtyUI(itemId);
  let v = parseInt(el.textContent || '0', 10);
  if (v > 0) el.textContent = --v;
}

/* ---------- Cart functions ---------- */
function addToCart(itemId) {
  const qtyUi = getQtyUI(itemId);
  let qty = qtyUi ? parseInt(qtyUi.textContent || '0', 10) : 1;
  if (!qty || qty < 1) qty = 1;

  const existing = cart.find(c => c.itemId === itemId);
  if (existing) existing.qty += qty;
  else cart.push({ itemId, qty });
  updateCartUI();
  if (qtyUi) qtyUi.textContent = '0';
}

function updateCartUI() {
  cartList.innerHTML = '';
  let subtotal = 0;
  cart.forEach(entry => {
    const item = menuItems.find(m => m.id === entry.itemId);
    if (!item) return;
    const li = document.createElement('li');
    li.innerHTML = `
      <div>
        <strong>${item.name}</strong>
        <div class="muted">₹${item.price} × ${entry.qty}</div>
      </div>
      <div>
        <button class="btn" onclick="changeQty('${entry.itemId}', -1)">-</button>
        <span class="qty">${entry.qty}</span>
        <button class="btn" onclick="changeQty('${entry.itemId}', 1)">+</button>
        <button class="btn" onclick="removeFromCart('${entry.itemId}')">Remove</button>
      </div>
    `;
    cartList.appendChild(li);
    subtotal += item.price * entry.qty;
  });
  subtotalEl.textContent = `₹${subtotal}`;
  deliveryFeeEl.textContent = `₹${cart.length ? DELIVERY_FEE : 0}`;
  const total = subtotal + (cart.length ? DELIVERY_FEE : 0);
  totalAmountEl.textContent = `₹${total}`;
}

/* change qty in cart */
function changeQty(itemId, delta) {
  const entry = cart.find(c => c.itemId === itemId);
  if (!entry) return;
  entry.qty += delta;
  if (entry.qty <= 0) {
    cart = cart.filter(c => c.itemId !== itemId);
  }
  updateCartUI();
}

/* remove item */
function removeFromCart(itemId) {
  cart = cart.filter(c => c.itemId !== itemId);
  updateCartUI();
}

/* ---------- Local order persistence / history ---------- */
function saveLocalOrder(record) {
  const arr = JSON.parse(localStorage.getItem('amma_orders') || '[]');
  arr.unshift(record);
  localStorage.setItem('amma_orders', JSON.stringify(arr));
  renderLocalOrders();
}
function renderLocalOrders() {
  const arr = JSON.parse(localStorage.getItem('amma_orders') || '[]');
  localOrdersEl.innerHTML = '';
  arr.forEach(o => {
    const li = document.createElement('li');
    li.innerHTML = `${o.id} - ${o.total} - ${o.createdAt} <button onclick="viewTracking('${o.id}')">Track</button>`;
    localOrdersEl.appendChild(li);
  });
}

/* ---------- FIRESTORE save (prototype) ---------- */
async function saveOrderToFirestore(orderData) {
  if (!db) return alert('Firestore not configured. Replace firebaseConfig to enable.');
  try {
    const doc = await db.collection('orders').add(orderData);
    alert('Order saved to Firestore: ' + doc.id);
  } catch (e) {
    console.error(e);
    alert('Failed to save to Firestore. See console.');
  }
}

/* ---------- RAZORPAY checkout (client-side flow) ----------
   Important: For production create order on server and pass razorpay_order_id
   Here we show a client-side demo using a generated options object.
------------------------------------------------------------*/
payBtn.addEventListener('click', async () => {
  if (!cart.length) return alert('Cart is empty.');
  const user = JSON.parse(localStorage.getItem('amma_user') || 'null');
  if (!user) return alert('Please login/signup before paying.');

  // calculate amounts in paise
  const totalText = totalAmountEl.textContent.replace('₹','').trim();
  const amountINR = parseFloat(totalText) || 0;
  const amountPaise = Math.round(amountINR * 100);

  // In real app: POST /create-order (server) which calls Razorpay orders.create and returns order.id
  // For this demo we open checkout with basic options (pre-fill). Replace key with your test key.
  const options = {
    key: 'rzp_test_YOUR_TEST_KEY', // <<-- replace with your Razorpay key
    amount: amountPaise,
    currency: 'INR',
    name: 'Amma ruchulu',
    description: 'Food Order Payment',
    handler: function (response) {
      // response.razorpay_payment_id etc.
      const orderRecord = finalizeOrder('paid', amountINR, response);
      alert('Payment successful. Payment ID: ' + response.razorpay_payment_id);
      // open tracking
      viewTracking(orderRecord.id);
    },
    prefill: {
      name: user.name,
      contact: user.phone
    },
    modal: {
      ondismiss: function(){ alert('Payment popup closed.'); }
    }
  };
  const rzp = new Razorpay(options);
  rzp.open();
});

/* finalize order (local record + optional firestore save) */
function finalizeOrder(status, totalValue, paymentResponse = null) {
  const id = 'ORD' + Date.now();
  const now = new Date().toLocaleString();
  const itemsDetailed = cart.map(c => {
    const mi = menuItems.find(m => m.id === c.itemId);
    return { id: mi.id, name: mi.name, price: mi.price, qty: c.qty };
  });
  const orderRecord = {
    id,
    user: JSON.parse(localStorage.getItem('amma_user') || 'null'),
    items: itemsDetailed,
    status,
    payment: paymentResponse,
    subtotal: parseFloat((itemsDetailed.reduce((s,i)=>s+i.price*i.qty,0)).toFixed(2)),
    delivery: cart.length ? DELIVERY_FEE : 0,
    total: totalValue,
    createdAt: now
  };
  // save local
  saveLocalOrder(orderRecord);
  saveOrderBtn.disabled = false;
  // optionally save to Firestore automatically if configured
  if (db) {
    saveOrderToFirestore(orderRecord);
  }
  // clear cart
  cart = [];
  updateCartUI();
  return orderRecord;
}

/* Save Order button handler */
saveOrderBtn.addEventListener('click', () => {
  if (!cart.length) return alert('Cart empty.');
  const totalText = totalAmountEl.textContent.replace('₹','').trim();
  const amountINR = parseFloat(totalText) || 0;
  const record = finalizeOrder('saved', amountINR, null);
  alert('Order saved locally as ' + record.id + '. You can also open Tracking.');
});

/* ---------- Tracking simulation ---------- */
function viewTracking(orderId) {
  // find order from local storage
  const arr = JSON.parse(localStorage.getItem('amma_orders') || '[]');
  const rec = arr.find(r => r.id === orderId);
  if (!rec) return alert('Order not found in history.');
  trackingSection.classList.remove('hidden');
  trackOrderId.textContent = rec.id;
  // ETA simulation: now + random 20-45 minutes
  const etaMin = 20 + Math.floor(Math.random()*26);
  trackETA.textContent = `${etaMin} mins`;
  // timeline example statuses
  const statuses = [
    { s: 'Order Confirmed', t: 'Restaurant accepted your order' },
    { s: 'Preparing', t: 'Chef is preparing your food' },
    { s: 'Out for Delivery', t: 'Delivery partner enroute' },
    { s: 'Delivered', t: 'Enjoy your meal!' }
  ];
  statusTimeline.innerHTML = '';
  statuses.forEach((st, i) => {
    const li = document.createElement('li');
    li.textContent = `${st.s} — ${st.t}`;
    statusTimeline.appendChild(li);
  });
}
closeTracking.addEventListener('click', () => {
  trackingSection.classList.add('hidden');
});

/* ---------- search & filter events ---------- */
categoryFilter.addEventListener('change', () => {
  renderMenu(categoryFilter.value, searchInput.value);
});
searchInput.addEventListener('input', () => {
  renderMenu(categoryFilter.value, searchInput.value);
});

/* ---------- initialization ---------- */
function init() {
  populateCategoryFilter();
  renderMenu();
  renderLocalOrders();
  updateCartUI();
}
init();

/* Expose some functions for inline onclick usage */
window.addToCart = addToCart;
window.changeQty = changeQty;
window.removeFromCart = removeFromCart;
window.increaseQ = increaseQ;
window.decreaseQ = decreaseQ;
window.viewTracking = viewTracking;
