// ── CONFIG ──────────────────────────────────────────────
const API = 'http://localhost:8080';

// ── STATE ───────────────────────────────────────────────
const state = {
  token: sessionStorage.getItem('choco_token') || null,
  user:  JSON.parse(sessionStorage.getItem('choco_user') || 'null'),
  cart:  { items: [], total: 0 },
};

// ── HELPERS ─────────────────────────────────────────────
function fmt(n) {
  const num = Number(n);
  if (isNaN(num) || n === null || n === undefined) return '—';
  return num.toLocaleString('vi-VN') + '₫';
}

function fmtDate(s) {
  if (!s) return '—';
  const d = new Date(s);
  return d.toLocaleDateString('vi-VN');
}

function statusLabel(s) {
  return {
    CHO_XU_LY: '⏳ Chờ xử lý',
    DANG_DONG_GOI: '📦 Đang đóng gói',
    DANG_GIAO: '🚚 Đang giao',
    DA_GIAO: '✅ Đã giao',
    DA_HUY: '❌ Đã hủy',
  }[s] || s;
}

function statusClass(s) {
  return {
    CHO_XU_LY: 'badge-gold',
    DANG_DONG_GOI: 'badge-gold',
    DANG_GIAO: 'badge-green',
    DA_GIAO: 'badge-green',
    DA_HUY: 'badge-red',
  }[s] || 'badge-gray';
}

function emojiFor(name = '') {
  const n = name.toLowerCase();
  if (n.includes('dark') || n.includes('đen')) return '🍫';
  if (n.includes('milk') || n.includes('sữa')) return '🥛';
  if (n.includes('white') || n.includes('trắng')) return '⬜';
  if (n.includes('nut') || n.includes('almond') || n.includes('hạt')) return '🌰';
  if (n.includes('berry') || n.includes('dâu')) return '🍓';
  if (n.includes('mint') || n.includes('bạc hà')) return '🌿';
  if (n.includes('caramel')) return '🍮';
  if (n.includes('gift') || n.includes('hộp')) return '🎁';
  return '🍫';
}

function renderProductImage(imgUrl, altText = 'Sản phẩm') {
  if (imgUrl) {
    let src = imgUrl;
    // Tự động nối thêm /uploads/ nếu backend chỉ lưu tên file
    if (!imgUrl.startsWith('http') && !imgUrl.startsWith('uploads/') && !imgUrl.startsWith('/uploads/')) {
      src = `${API}/uploads/${imgUrl}`;
    } else if (imgUrl.startsWith('uploads/') || imgUrl.startsWith('/uploads/')) {
      src = `${API}${imgUrl.startsWith('/') ? '' : '/'}${imgUrl}`;
    }
    return `<img src="${src}" alt="${altText}" style="width:100%; height:100%; object-fit:cover; border-radius:inherit;">`;
  }
  // Nếu chưa có ảnh, hiển thị logo hoặc hình mặc định
  return `<div style="display:flex;align-items:center;justify-content:center;height:100%;width:100%;background:#f5f0e8;color:#c8b090;font-size:3rem;">🍫</div>`;
}

// ── TOAST ───────────────────────────────────────────────
function toast(msg, type = 'ok') {
  const container = document.getElementById('toast');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast-item toast-${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── API CALL ─────────────────────────────────────────────
async function api(method, path, body = null, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers['Authorization'] = 'Bearer ' + state.token;
  try {
    const res = await fetch(API + path, {
      method, headers,
      body: body ? JSON.stringify(body) : undefined,
      ...opts,
    });
    const data = await res.json();
    if (!res.ok) {
      // BE trả lỗi validation trong data (object { field: message })
      const detail = (data.data && typeof data.data === 'object')
        ? Object.values(data.data).join(' | ')
        : null;
      throw new Error(detail || data.message || 'Lỗi server');
    }
    return data;
  } catch (e) {
    throw e;
  }
}

// ── AUTH ─────────────────────────────────────────────────
async function login(email, password) {
  const data = await api('POST', '/api/auth/login', { email, password });
  state.token = data.data.token;
  state.user  = data.data.user;
  sessionStorage.setItem('choco_token', state.token);
  sessionStorage.setItem('choco_user',  JSON.stringify(state.user));
  updateAuthUI();
  return data;
}

async function register(payload) {
  return api('POST', '/api/auth/register', payload);
}

function logout() {
  state.token = null;
  state.user  = null;
  sessionStorage.removeItem('choco_token');
  sessionStorage.removeItem('choco_user');
  state.cart = { items: [], total: 0 };
  updateAuthUI();
  updateCartUI();
  closeDropdown();
  window.location.href = 'index.html';
}

function updateAuthUI() {
  const btnEl = document.getElementById('userBtn');
  const ddEl  = document.getElementById('userDropdown');
  const loginLinkEl = document.getElementById('loginLink');
  if (!btnEl) return;
  if (state.user) {
    btnEl.textContent = '👤 ' + (state.user.fullName?.split(' ').pop() || state.user.email);
    const isAdmin = ['ADMIN','STAFF'].includes(state.user.roleName);
    // Ẩn giỏ hàng với admin/staff
    const cartBtn = document.getElementById('cartBtn');
    if (cartBtn) cartBtn.style.display = isAdmin ? 'none' : '';
    if (ddEl) {
      ddEl.innerHTML = `
        ${!isAdmin ? '<a href="orders.html">📦 Đơn hàng của tôi</a>' : ''}
        ${isAdmin ? '<a href="admin.html#orders">⚙️ Quản lý</a>' : ''}
        <a href="profile.html">👤 Tài khoản</a>
        <hr>
        <button onclick="logout()">🚪 Đăng xuất</button>`;
    }
    if (loginLinkEl) loginLinkEl.style.display = 'none';
  } else {
    btnEl.textContent = '🔐 Đăng nhập';
    if (ddEl) {
      ddEl.innerHTML = `
        <a href="#" onclick="openModal('loginModal')">Đăng nhập</a>
        <a href="#" onclick="openModal('registerModal');if(typeof loadZonesForRegister==='function')loadZonesForRegister()">Đăng ký</a>
        <a href="forgot-password.html">Quên mật khẩu?</a>`;
    }
    if (loginLinkEl) loginLinkEl.style.display = '';
  }

  // --- BẮT ĐẦU: Logic ghim nút Đơn hàng lên thanh điều hướng ---
  const navLinks = document.querySelector('.nav-links');
  if (navLinks) {
    // Tìm xem trên thanh menu đã có link orders.html chưa
    let orderLink = Array.from(navLinks.querySelectorAll('a')).find(a => a.getAttribute('href') === 'orders.html');
    
    if (state.user && !['ADMIN', 'STAFF'].includes(state.user.roleName)) {
      // 1. Nếu là KHÁCH HÀNG ĐÃ ĐĂNG NHẬP -> Hiện nút
      if (!orderLink) {
        // Nếu chưa có thì tự động tạo thêm vào cuối menu
        const isOrdersPage = window.location.pathname.includes('orders.html');
        navLinks.insertAdjacentHTML('beforeend', `<a href="orders.html" class="${isOrdersPage ? 'active' : ''}">Đơn hàng</a>`);
      } else {
        orderLink.style.display = ''; // Hiện lại nếu trước đó bị ẩn
      }
    } else {
      // 2. Nếu CHƯA ĐĂNG NHẬP hoặc LÀ ADMIN -> Ẩn nút đi cho gọn
      if (orderLink) {
        orderLink.style.display = 'none';
      }
    }
  }
}

function toggleDropdown() {
  document.getElementById('userDropdown')?.classList.toggle('open');
}
function closeDropdown() {
  document.getElementById('userDropdown')?.classList.remove('open');
}
document.addEventListener('click', e => {
  if (!e.target.closest('.user-menu')) closeDropdown();
});

// ── MODAL ────────────────────────────────────────────────
function openModal(id) {
  document.getElementById(id)?.classList.add('open');
  closeDropdown();
}
function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
});

// ── CART ─────────────────────────────────────────────────
async function loadCart() {
  if (!state.token) { state.cart = { items: [], total: 0 }; updateCartUI(); return; }
  try {
    const data = await api('GET', '/api/cart');
    state.cart = data.data || { items: [], total: 0 };
    updateCartUI();
  } catch {}
}

async function addToCart(productId, quantity = 1) {
  if (!state.token) { openModal('loginModal'); toast('Vui lòng đăng nhập để thêm vào giỏ', 'err'); return; }

  // 👉 ĐOẠN CODE MỚI: Kiểm tra xem sản phẩm đã có trong giỏ chưa
  const existingItem = state.cart?.items?.find(i => i.productId === productId);
  if (existingItem) {
    const maxStock = existingItem.totalStock || existingItem.stock || existingItem.stockQuantity || 999;
    
    // Nếu lấy số đang có trong giỏ + số chuẩn bị thêm mà vượt quá tồn kho -> Chặn luôn!
    if (existingItem.quantity + quantity > maxStock) {
      toast(`Chỉ còn tối đa  ${maxStock} sản phẩm! `, 'err');
      openCartDrawer(); // Mở luôn giỏ hàng ra cho khách tự thấy
      return; // Dừng lại, không gọi API nữa
    }
  }

  try {
    await api('POST', '/api/cart/items', { productId, quantity });
    await loadCart();
    toast('Đã thêm vào giỏ hàng 🛒');
    openCartDrawer();
  } catch (e) { toast(e.message, 'err'); }
}

async function removeFromCart(itemId) {
  try {
    await api('DELETE', '/api/cart/items/' + itemId);
    await loadCart();
    toast('Đã xóa khỏi giỏ hàng');
  } catch (e) { toast(e.message, 'err'); }
}

// 1. HÀM CẬP NHẬT SỐ LƯỢNG (Xử lý giới hạn tồn kho)
async function updateCartQty(itemId, newQty, maxStock = 999, currentQty = 1) {
  let parsedQty = parseInt(newQty);
  
  if (isNaN(parsedQty) || parsedQty < 1) return removeFromCart(itemId);
  
  if (parsedQty > maxStock) {
    toast('Đã đạt số lượng tồn kho tối đa!', 'err');
    parsedQty = maxStock;
    if (currentQty >= maxStock) {
      await loadCart();
      return; 
    }
  }
  
  try {
    await api('PUT', '/api/cart/items/' + itemId + '?quantity=' + parsedQty);
    await loadCart();
  } catch (e) { 
    toast(e.message, 'err'); 
    await loadCart(); 
  }
}

// 2. HÀM VẼ GIỎ HÀNG (Hiển thị ô nhập số và tự động mờ nút)
function updateCartUI() {
  const items = state.cart?.items || [];
  const count = items.reduce((s, i) => s + (i.quantity || 0), 0);
  const total = state.cart?.totalAmount || items.reduce((s, i) => s + (i.price || i.unitPrice || 0) * i.quantity, 0);

  // Cập nhật số lượng trên icon giỏ hàng
  const badge = document.querySelector('.cart-count');
  if (badge) { badge.textContent = count; badge.style.display = count ? 'flex' : 'none'; }

  const body = document.getElementById('cartBody');
  const footerEl = document.getElementById('cartFooter');
  if (!body) return;

  // Nếu giỏ hàng trống
  if (!items.length) {
    body.innerHTML = `<div class="empty"><div class="empty-icon">🛒</div><h3>Giỏ hàng trống</h3><p>Thêm sản phẩm để bắt đầu mua sắm</p></div>`;
    if (footerEl) footerEl.innerHTML = '';
    return;
  }

  // Nếu có hàng, tiến hành vẽ danh sách
  body.innerHTML = items.map(item => {
    const maxStock = item.totalStock || item.stock || item.stockQuantity || 999;
    
    return `
    <div class="cart-item" style="display: flex; gap: 16px; margin-bottom: 20px; align-items: center; border-bottom: 1px solid #f0f0f0; padding-bottom: 16px;">
      
      <div class="cart-item-img" style="width: 75px; height: 75px; flex-shrink: 0; border-radius: 8px; overflow: hidden; border: 1px solid #ebebeb;">
        ${renderProductImage(item.productImage || item.mainImage || item.imageUrl || item.image, item.productName)}
      </div>
      
      <div class="cart-item-info" style="flex: 1;">
        <div class="cart-item-name" style="font-weight: 600; font-size: 14px; color: #333; margin-bottom: 4px; line-height: 1.4;">${item.productName}</div>
        <div class="cart-item-price" style="color: var(--gold); font-weight: 600; font-size: 14px; margin-bottom: 10px;">${fmt(item.unitPrice || item.price)}</div>
        
        <div class="cart-item-qty" style="display: flex; align-items: center;">
          
          <div style="display: flex; align-items: center; border: 1px solid #ddd; border-radius: 6px; padding: 2px;">
            <button class="qty-btn" style="border: none; background: none; font-size: 16px; width: 28px; cursor: pointer; color: #333;" 
                    onclick="updateCartQty(${item.cartItemId||item.id}, ${item.quantity - 1}, ${maxStock}, ${item.quantity})">−</button>
            
            <input type="number" value="${item.quantity}" min="1" max="${maxStock}"
                   oninput="if(parseInt(this.value) > ${maxStock}) { this.value = ${maxStock}; toast('Chỉ còn tối đa ' + ${maxStock} + ' sản phẩm!', 'err'); }"
                   onchange="updateCartQty(${item.cartItemId||item.id}, this.value, ${maxStock}, ${item.quantity})"
                   style="width: 36px; text-align: center; border: none; background: transparent; font-weight: 600; font-size: 14px; outline: none; padding: 0;">
                   
            <button class="qty-btn" style="border: none; background: none; font-size: 16px; width: 28px; cursor: pointer; color: #333;" 
                    onclick="updateCartQty(${item.cartItemId||item.id}, ${item.quantity + 1}, ${maxStock}, ${item.quantity})">+</button>
          </div>
          
          <button class="btn btn-ghost btn-sm" style="margin-left: auto; color: #ef4444; border: none; background: none; cursor: pointer; font-size: 16px; padding: 4px 8px;" 
                  onclick="removeFromCart(${item.cartItemId||item.id})">🗑</button>
        </div>
      </div>
      
    </div>`;
  }).join('');

  // Vẽ phần tính tiền ở dưới cùng
  if (footerEl) {
    footerEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <span style="color:var(--muted)">Tổng cộng</span>
        <span style="font-size:20px;font-weight:700;color:var(--gold)">${fmt(total)}</span>
      </div>
      <a href="checkout.html" class="btn btn-gold btn-full">Tiến hành thanh toán →</a>`;
  }
}

function openCartDrawer() {
  document.getElementById('cartDrawer')?.classList.add('open');
  document.getElementById('drawerOverlay')?.classList.add('open');
}
function closeCartDrawer() {
  document.getElementById('cartDrawer')?.classList.remove('open');
  document.getElementById('drawerOverlay')?.classList.remove('open');
}

// ── PRODUCTS ─────────────────────────────────────────────
async function getProducts(params = {}) {
  const q = new URLSearchParams({ page: 0, size: 12, ...params });
  const data = await api('GET', '/api/products?' + q);
  return data.data;
}

async function getCategories() {
  const data = await api('GET', '/api/categories');
  return data.data || [];
}

async function getShippingZones() {
  const data = await api('GET', '/api/shipping-zones');
  return data.data || [];
}

// ── SCROLL REVEAL ────────────────────────────────────────
function initReveal() {
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
  }, { threshold: 0.1 });
  document.querySelectorAll('.reveal').forEach(el => obs.observe(el));
}

// ── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  updateAuthUI();
  if (state.token) loadCart();
  initReveal();
});

async function doRegister() {
  const pass  = document.getElementById('r-pass').value;
  const pass2 = document.getElementById('r-pass2').value;
  if (pass !== pass2) { toast('Mật khẩu xác nhận không khớp', 'err'); return; }
  if (pass.length < 6)  { toast('Mật khẩu tối thiểu 6 ký tự', 'err'); return; }
  
  const fullName = document.getElementById('r-name').value.trim();
  const phone    = document.getElementById('r-phone').value.trim();
  const email    = document.getElementById('r-email').value.trim();
  const username = document.getElementById('r-user').value.trim();
  const zoneId   = parseInt(document.getElementById('r-city').value);
  const address  = document.getElementById('r-address').value.trim();
  
  if (!fullName)  { toast('Vui lòng nhập họ tên', 'err'); return; }
  if (!username)  { toast('Vui lòng nhập tên đăng nhập', 'err'); return; }
  // THÊM 4 DÒNG NÀY ĐỂ BẢO VỆ BACKEND:
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    toast('Tên đăng nhập chỉ được chứa chữ cái không dấu, số và dấu gạch dưới!', 'err');
    return;
  }
  if (!phone)     { toast('Vui lòng nhập số điện thoại', 'err'); return; }
  
  // ---> ĐOẠN MỚI THÊM: KIỂM TRA SĐT HỢP LỆ <---
  if (!isValidPhone(phone)) {
    toast('Số điện thoại không hợp lệ! Vui lòng nhập lại.', 'err');
    return;
  }
  
  if (!email)     { toast('Vui lòng nhập email', 'err'); return; }
  if (!zoneId)    { toast('Vui lòng chọn Tỉnh/Thành phố', 'err'); return; }
  if (!address)   { toast('Vui lòng nhập địa chỉ chi tiết', 'err'); return; }
  
  try {
    await register({
      username, fullName, phone, email, password: pass,
      initialAddress: { shippingZoneId: zoneId, addressDetail: address }
    });
    toast('Đăng ký thành công! Hãy đăng nhập');
    closeModal('registerModal');
    openModal('loginModal');
  } catch(e) { toast(e.message,'err'); }
}

async function loadZonesForRegister() {
  const sel = document.getElementById('r-city');
  if (!sel) return;
  try {
    const zones = await getShippingZones();
    if (zones && zones.length > 0) {
      sel.innerHTML = '<option value="">Chọn Tỉnh/Thành phố</option>' +
        zones.map(z => {
          const name = z.name || z.zoneName || z.cityName || ('Zone ' + z.id);
          return `<option value="${z.id}">${name}</option>`;
        }).join('');
      return;
    }
  } catch(e) { console.warn('API zones lỗi, dùng danh sách mặc định', e); }
  // Fallback: hardcode nếu API lỗi
  const defaults = [
    {id:1, name:'Hà Nội'}, {id:2, name:'TP. Hồ Chí Minh'},
    {id:3, name:'Đà Nẵng'}, {id:4, name:'Hải Phòng'},
    {id:5, name:'Cần Thơ'}, {id:6, name:'Bình Dương'},
    {id:7, name:'Đồng Nai'}, {id:8, name:'Khánh Hòa'},
    {id:9, name:'Thừa Thiên Huế'}, {id:10, name:'Quảng Ninh'},
    {id:11, name:'Nghệ An'}, {id:12, name:'Thanh Hóa'},
    {id:13, name:'Bà Rịa - Vũng Tàu'}, {id:14, name:'Lâm Đồng'},
    {id:15, name:'Tỉnh/Thành phố khác'}
  ];
  sel.innerHTML = '<option value="">Chọn Tỉnh/Thành phố</option>' +
    defaults.map(z => `<option value="${z.id}">${z.name}</option>`).join('');
}

// Hàm kiểm tra số điện thoại chuẩn Việt Nam
function isValidPhone(phone) {
  // Biểu thức chính quy: Bắt đầu bằng 0, theo sau là 3,5,7,8,9 và có đúng 8 số phía sau
  const regex = /^(0[3|5|7|8|9])+([0-9]{8})$/;
  return regex.test(phone);
}