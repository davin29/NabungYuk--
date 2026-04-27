const quotes = [
    "Sedikit hari ini, besar nanti.",
    "Nabung itu bukan soal jumlah, tapi soal kebiasaan.",
    "Receh yang kamu simpan hari ini, bisa jadi impian besok.",
    "Mulai dari kecil, capai yang besar.",
    "Berakit rakit ke hulu berenang renang ketepian.",
    "“Sesungguhnya bersama kesulitan ada kemudahan.” (QS. Al-Insyirah: 5-6).",
    "Sedikit dikit lama lama jadi bukit."
];

const placeholders = ["iPhone 15", "PS5 Slim", "Motor Vario", "MacBook Air", "RTX 4090"];

let db = JSON.parse(localStorage.getItem('nabung_yuk_db')) || [];
let reminderInterval;
let lastNotifSent = ""; // Biar notif ga muncul tiap detik di menit yang sama

function initApp() {
    document.getElementById('randomQuote').innerText = quotes[Math.floor(Math.random() * quotes.length)];
    document.getElementById('itemName').placeholder = "Contoh: " + placeholders[Math.floor(Math.random() * placeholders.length)];
    
    // Load Settings
    if(localStorage.getItem('dark_mode') === 'true') document.body.classList.add('dark-mode');
    
    const savedColor = localStorage.getItem('theme_color');
    if(savedColor) changeThemeColor(savedColor);

    const savedTime = localStorage.getItem('reminder_time');
    if (savedTime) {
        document.getElementById('notifTime').value = savedTime;
        document.getElementById('notifStatus').style.display = 'block';
        startReminderCheck();
    }

    render();
}

// NOTIFIKASI LOGIC
function saveNotifTime() {
    const timeVal = document.getElementById('notifTime').value;
    if (timeVal) {
        localStorage.setItem('reminder_time', timeVal);
        document.getElementById('notifStatus').style.display = 'block';
        
        if (Notification.permission !== "granted") {
            Notification.requestPermission();
        }
        startReminderCheck();
    }
}

function startReminderCheck() {
    if (reminderInterval) clearInterval(reminderInterval);

    reminderInterval = setInterval(() => {
        const now = new Date();
        const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const targetTime = localStorage.getItem('reminder_time');

        // Kirim notif jika waktu cocok dan belum dikirim di menit ini
        if (currentTime === targetTime && lastNotifSent !== currentTime) {
            sendReminderNotification();
            lastNotifSent = currentTime; 
        }
    }, 10000); // Cek tiap 10 detik
}

function sendReminderNotification() {
    if (Notification.permission === "granted") {
        new Notification("💰 Waktunya Nabung!", {
            body: "Halo! Jangan lupa isi celengan target impianmu hari ini ya.",
            icon: "data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>💰</text></svg>"
        });
    }
}

function testNotif() {
    if (Notification.permission !== "granted") {
        Notification.requestPermission().then(p => { if(p === 'granted') sendReminderNotification(); });
    } else {
        sendReminderNotification();
    }
}

// UI & THEME LOGIC
function toggleModal(s) { document.getElementById('addModal').style.display = s ? 'flex' : 'none'; }
function toggleSettings() { document.getElementById('settingsMenu').classList.toggle('open'); }

function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('dark_mode', document.body.classList.contains('dark-mode'));
}

function changeThemeColor(c) {
    document.documentElement.style.setProperty('--primary', c);
    document.documentElement.style.setProperty('--primary-grad', `linear-gradient(135deg, ${c} 0%, #FFD180 100%)`);
    localStorage.setItem('theme_color', c);
    document.getElementById('themeColor').value = c;
}

// CRUD LOGIC
function createNewTarget() {
    const name = document.getElementById('itemName').value;
    const price = parseFloat(document.getElementById('totalPrice').value);
    const step = parseFloat(document.getElementById('nominalStep').value) || 0;
    const type = document.getElementById('saveType').value;
    const file = document.getElementById('imageFile').files[0];

    if(!name || isNaN(price)) return alert("Isi Nama & Harga!");

    const save = (img) => {
        db.push({ id: Date.now(), name, price, current: 0, step, type, history: [], img: img || 'https://via.placeholder.com/150?text=Goal' });
        sync();
        toggleModal(false);
        resetForm();
    };

    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => save(e.target.result);
        reader.readAsDataURL(file);
    } else { save(null); }
}

function updateSaldo(id, isTambah) {
    const i = db.findIndex(x => x.id === id);
    const val = parseFloat(prompt(isTambah ? "Nabung berapa? (Rp)" : "Ambil saldo? (Rp)"));
    if (isNaN(val) || val <= 0) return;

    const tgl = new Date().toLocaleDateString('id-ID', {day:'numeric', month:'short'});
    if(isTambah) {
        db[i].current += val;
        db[i].history.unshift(`${tgl}: +Rp${val.toLocaleString()}`);
    } else {
        db[i].current -= val;
        db[i].history.unshift(`${tgl}: -Rp${val.toLocaleString()}`);
    }

    if(db[i].current < 0) db[i].current = 0;
    if(db[i].current >= db[i].price) {
        db[i].current = db[i].price;
        confetti({ particleCount: 200, spread: 80, origin: { y: 0.7 } });
    }
    sync();
}

function deleteItem(id) {
    if(confirm("Hapus target ini?")) {
        db = db.filter(x => x.id !== id);
        sync();
    }
}

function sync() {
    localStorage.setItem('nabung_yuk_db', JSON.stringify(db));
    render();
}

function render() {
    const list = document.getElementById('savingsList');
    const empty = document.getElementById('emptyState');
    list.innerHTML = '';

    if(db.length === 0) {
        empty.style.display = 'block';
    } else {
        empty.style.display = 'none';
        db.forEach(item => {
            const pct = ((item.current / item.price) * 100).toFixed(1);
            const sisa = item.price - item.current;
            const unit = item.type === 'day' ? 'Hari' : item.type === 'week' ? 'Minggu' : 'Bulan';
            const est = item.step > 0 ? Math.ceil(sisa / item.step) : '?';

            list.innerHTML += `
                <div class="card">
                    <button class="close-btn" style="font-size:18px" onclick="deleteItem(${item.id})">×</button>
                    <div class="item-header">
                        <img src="${item.img}" class="item-img">
                        <div style="flex:1">
                            <h4 style="margin:0">${item.name}</h4>
                            <div style="display:flex; justify-content:space-between; font-size:12px; margin-top:6px">
                                <span><b>Rp ${item.current.toLocaleString()}</b></span>
                                <span style="color:var(--text-sub)">Target: ${item.price.toLocaleString()}</span>
                            </div>
                            <div class="progress-bg"><div class="progress-fill" style="width:${pct}%"></div></div>
                            <div style="display:flex; gap:10px; margin-top:10px">
                                <button class="btn-act btn-plus" onclick="updateSaldo(${item.id}, true)">+ Nabung</button>
                                <button class="btn-act btn-minus" onclick="updateSaldo(${item.id}, false)">- Ambil</button>
                            </div>
                        </div>
                    </div>
                    <div class="history-text"><b>Riwayat:</b> ${item.history.slice(0, 2).join(' | ') || 'Kosong'}</div>
                </div>`;
        });
    }
}

function resetForm() {
    document.getElementById('itemName').value = '';
    document.getElementById('totalPrice').value = '';
    document.getElementById('nominalStep').value = '';
    document.getElementById('imageFile').value = '';
}

window.onload = initApp;