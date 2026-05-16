// --- STATE / DATA APLIKASI ---
let transactions = JSON.parse(localStorage.getItem('transactions')) || [];
let customCategories = JSON.parse(localStorage.getItem('customCategories')) || [];

// --- ELEMEN DOM ---
const themeToggleBtn = document.getElementById('theme-toggle');
const transactionForm = document.getElementById('transaction-form');
const customCategoryForm = document.getElementById('custom-category-form');
const categorySelect = document.getElementById('category');
const transactionList = document.getElementById('transaction-list');
const balanceDisplay = document.getElementById('balance-display');
const monthlySpendingDisplay = document.getElementById('monthly-spending-display');
const monthFilter = document.getElementById('month-filter');
const spendingChart = document.getElementById('spending-chart');
const chartLegend = document.getElementById('chart-legend');

// Set default input bulan ke bulan saat ini (YYYY-MM)
const today = new Date();
const currentYearMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
monthFilter.value = currentYearMonth;

// DAFTAR WARNA UNTUK DIAGRAM
const colors = ['#2ecc71', '#3498db', '#9b59b6', '#f1c40f', '#e67e22', '#e74c3c', '#1abc9c', '#34495e'];

// --- 1. LOGIKA FITUR BARU: DARK / LIGHT MODE ---
const currentTheme = localStorage.getItem('theme');
if (currentTheme === 'dark') {
  document.body.classList.add('dark-theme');
  themeToggleBtn.textContent = '☀️ Light Mode';
}

themeToggleBtn.addEventListener('click', () => {
  document.body.classList.toggle('dark-theme');
  let theme = 'light';
  if (document.body.classList.contains('dark-theme')) {
    theme = 'dark';
    themeToggleBtn.textContent = '☀️ Light Mode';
  } else {
    themeToggleBtn.textContent = '🌙 Dark Mode';
  }
  localStorage.setItem('theme', theme);
  updateUI(); // Redraw chart untuk menyesuaikan font warna teks di dark mode
});

// --- 2. LOGIKA FITUR BARU: CUSTOM CATEGORY ---
function loadCategories() {
  categorySelect.innerHTML = `
    <option value="" disabled selected>Select a category</option>
    <option value="Food">Food</option>
    <option value="Transport">Transport</option>
    <option value="Fun">Fun</option>
  `;
  customCategories.forEach(cat => {
    const option = document.createElement('option');
    option.value = cat;
    option.textContent = cat;
    categorySelect.appendChild(option);
  });
}

customCategoryForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const newCatInput = document.getElementById('new-category-name');
  const errorSpan = document.getElementById('custom-category-error');
  const value = newCatInput.value.trim();

  if (!value) {
    errorSpan.textContent = 'Category name cannot be empty!';
    return;
  }
  
  const defaultCats = ['Food', 'Transport', 'Fun'];
  if (defaultCats.includes(value) || customCategories.includes(value)) {
    errorSpan.textContent = 'Category already exists!';
    return;
  }

  errorSpan.textContent = '';
  customCategories.push(value);
  localStorage.setItem('customCategories', JSON.stringify(customCategories));
  
  loadCategories();
  newCatInput.value = '';
  updateUI();
});

// --- 3. FUNGSI BARU: MENGGAMBAR PIE CHART (VANILLA JS) ---
function renderChart(monthlyTransactions) {
  const ctx = spendingChart.getContext('2d');
  ctx.clearRect(0, 0, spendingChart.width, spendingChart.height);
  chartLegend.innerHTML = '';

  if (monthlyTransactions.length === 0) {
    // Jika tidak ada data, gambar lingkaran kosong abu-abu
    ctx.beginPath();
    ctx.arc(150, 150, 120, 0, 2 * Math.PI);
    ctx.fillStyle = document.body.classList.contains('dark-theme') ? '#333333' : '#e0e0e0';
    ctx.fill();
    
    const li = document.createElement('li');
    li.textContent = 'No data available for this month';
    chartLegend.appendChild(li);
    return;
  }

  // 1. Hitung total pengeluaran per kategori
  const categoryTotals = {};
  let totalSpending = 0;

  monthlyTransactions.forEach(t => {
    categoryTotals[t.category] = (categoryTotals[t.category] || 0) + t.amount;
    totalSpending += t.amount;
  });

  // 2. Gambar potongan lingkaran (Slices)
  let startAngle = 0;
  let colorIndex = 0;

  for (const category in categoryTotals) {
    const amount = categoryTotals[category];
    const sliceAngle = (amount / totalSpending) * 2 * Math.PI;
    const color = colors[colorIndex % colors.length];

    // Gambar Potongan Lingkaran
    ctx.beginPath();
    ctx.moveTo(150, 150); // Pusat canvas (width 300 / 2, height 300 / 2)
    ctx.arc(150, 150, 120, startAngle, startAngle + sliceAngle);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // 3. Buat Teks Legenda di Bawah Grafik
    const percentage = ((amount / totalSpending) * 100).toFixed(1);
    const li = document.createElement('li');
    li.style.display = 'flex';
    li.style.alignItems = 'center';
    li.style.marginBottom = '5px';
    li.innerHTML = `
      <span style="display:inline-block; width:15px; height:15px; background-color:${color}; margin-right:10px; border-radius:3px;"></span>
      <span>${category}: $${amount.toFixed(2)} (${percentage}%)</span>
    `;
    chartLegend.appendChild(li);

    startAngle += sliceAngle;
    colorIndex++;
  }
}

// --- 4. LOGIKA INTEGRASI UTAMA ---
function updateUI() {
  // Hitung Total Balance keseluruhan
  const total = transactions.reduce((sum, t) => sum + t.amount, 0);
  balanceDisplay.textContent = `$${total.toFixed(2)}`;

  // Hitung Filter Bulanan (Monthly Summary)
  const selectedMonth = monthFilter.value; 
  const monthlyTransactions = transactions.filter(t => t.date.startsWith(selectedMonth));
  
  const monthlyTotal = monthlyTransactions.reduce((sum, t) => sum + t.amount, 0);
  monthlySpendingDisplay.textContent = `$${monthlyTotal.toFixed(2)}`;

  // Render Riwayat Transaksi
  transactionList.innerHTML = '';
  monthlyTransactions.forEach((t, index) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span><strong>${t.name}</strong> (${t.category}) - $${t.amount.toFixed(2)} <small>${t.date}</small></span>
      <button onclick="deleteTransaction(${index})" class="delete-btn">❌</button>
    `;
    transactionList.appendChild(li);
  });

  // PANGGIL FUNGSI GAMBAR GRAFIK
  renderChart(monthlyTransactions);
}

// Tambah Transaksi Baru
transactionForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const itemName = document.getElementById('item-name').value.trim();
  const amount = parseFloat(document.getElementById('amount').value);
  const category = categorySelect.value;

  if (!itemName) { document.getElementById('item-name-error').textContent = 'Item name is required!'; return; }
  else { document.getElementById('item-name-error').textContent = ''; }
  
  if (isNaN(amount) || amount <= 0) { document.getElementById('amount-error').textContent = 'Valid amount is required!'; return; }
  else { document.getElementById('amount-error').textContent = ''; }
  
  if (!category) { document.getElementById('category-error').textContent = 'Please select a category!'; return; }
  else { document.getElementById('category-error').textContent = ''; }

  const newTransaction = {
    name: itemName,
    amount: amount,
    category: category,
    date: new Date().toISOString().split('T')[0]
  };

  transactions.push(newTransaction);
  localStorage.setItem('transactions', JSON.stringify(transactions));
  
  transactionForm.reset();
  updateUI();
});

// Fungsi Hapus Transaksi
window.deleteTransaction = function(index) {
  const selectedMonth = monthFilter.value;
  const monthlyTransactions = transactions.filter(t => t.date.startsWith(selectedMonth));
  const targetTransaction = monthlyTransactions[index];
  
  const originalIndex = transactions.indexOf(targetTransaction);
  if (originalIndex > -1) {
    transactions.splice(originalIndex, 1);
    localStorage.setItem('transactions', JSON.stringify(transactions));
    updateUI();
  }
}

monthFilter.addEventListener('change', updateUI);

// Jalankan saat aplikasi pertama kali dimuat
loadCategories();
updateUI();