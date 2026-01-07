// --- MA'LUMOTLAR BAZASI (Simulyatsiya) ---
// Haqiqiy loyihada bu ma'lumotlar serverda (Backend) turadi.

const defaultDb = {
    users: [
        // Bosh Admin
        { role: 'admin', login: 'tohirjon', password: 'xasanov', name: 'Bosh Admin', id: 'admin_1' }
    ],
    schools: [], // { id, name, directorLogin }
    classes: [], // { id, name, schoolId, teacherLogins: [] }
    students: [], // { id, name, surname, fatherName, classId, coins: 0 }
    messages: [], // { id, senderId, receiverId, text, file, fileType, timestamp }
    attendance: [], // { date, studentId, classId, status }
    news: [], // { id, title, content, date, author }
    groups: [] // { id, name, classId, type }
};

let db;
try {
    db = JSON.parse(localStorage.getItem('school_db')) || defaultDb;
} catch (e) {
    console.error("Ma'lumotlar bazasi xatoligi:", e);
    db = defaultDb;
}

function saveData() {
    try {
        localStorage.setItem('school_db', JSON.stringify(db));
    } catch (e) {
        console.error("Saqlashda xatolik (ehtimol joy yetmadi):", e);
        showAlert("Xatolik: Ma'lumotlarni saqlash uchun joy yetarli emas!");
    }
}

// Eski bazada messages bo'lmasa qo'shib qo'yamiz
if (!db.messages) {
    db.messages = [];
}
if (!db.attendance) {
    db.attendance = [];
}
if (!db.news) {
    db.news = [];
}
if (!db.groups) {
    db.groups = [];
}

// Migratsiya: Mavjud sinflar uchun guruhlar yaratish (agar bo'lmasa)
db.classes.forEach(c => {
    const genGroupId = 'g_gen_' + c.id;
    const stuGroupId = 'g_stu_' + c.id;
    if (!db.groups.some(g => g.id === genGroupId)) {
        db.groups.push({ id: genGroupId, name: c.name + ' - Umumiy', classId: c.id, type: 'general' });
    }
    if (!db.groups.some(g => g.id === stuGroupId)) {
        db.groups.push({ id: stuGroupId, name: c.name + ' - O\'quvchilar', classId: c.id, type: 'students' });
    }
});

// Migratsiya: Eski foydalanuvchilarda ID bo'lmasa, loginni ID sifatida ishlatamiz
db.users.forEach(u => {
    if (!u.id) u.id = u.login;
});
saveData();

// Tizim yuklanganda Admin ma'lumotlarini tekshirish va yangilash
const defaultAdmin = defaultDb.users.find(u => u.role === 'admin');
const adminIndex = db.users.findIndex(u => u.role === 'admin');

if (adminIndex === -1) {
    db.users.push(defaultAdmin);
    saveData();
} else {
    // Admin ma'lumotlarini har doim yangilash (parol yoki boshqa ma'lumotlar o'zgarganda)
    db.users[adminIndex] = defaultAdmin;
    saveData();
}

// Hozirgi kirgan foydalanuvchi
let currentUser = JSON.parse(localStorage.getItem('current_user')) || null;

// --- YORDAMCHI FUNKSIYALAR ---

function getEl(id) {
    return document.getElementById(id);
}

function show(id) {
    getEl(id).classList.remove('hidden');
}

function hide(id) {
    getEl(id).classList.add('hidden');
}

function showAlert(msg) {
    const alertBox = getEl('alert-box');
    alertBox.textContent = msg;
    alertBox.classList.remove('hidden');
    setTimeout(() => {
        alertBox.classList.add('hidden');
    }, 3000);
}

// Login va Parol unikalligini tekshirish
function isCredentialTaken(login, password) {
    const userTaken = db.users.some(u => u.login === login && u.password === password);
    const studentTaken = db.students.some(s => s.login === login && s.password === password);
    return userTaken || studentTaken;
}

// --- DARK MODE ---
function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    getEl('theme-toggle').textContent = isDark ? '☀️' : '🌙';
}

// Yuklanganda mavzuni tekshirish
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark') {
    document.body.classList.add('dark-mode');
    getEl('theme-toggle').textContent = '☀️';
}

// --- TIZIMGA KIRISH (LOGIN) ---

// Parolni ko'rsatish/yashirish
getEl('toggle-password').addEventListener('click', function() {
    const passwordInput = getEl('login-password');
    const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
    passwordInput.setAttribute('type', type);
    this.textContent = type === 'password' ? '👁️' : '🙈';
});

getEl('login-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const loginInput = getEl('login-username').value.trim();
    const passwordInput = getEl('login-password').value.trim();

    let user = db.users.find(u => u.login === loginInput && u.password === passwordInput);
    
    // Agar user topilmasa, o'quvchilardan qidiramiz
    if (!user) {
        const student = db.students.find(s => s.login === loginInput && s.password === passwordInput);
        if (student) {
            user = { ...student, role: 'student' }; // Sessiya uchun role qo'shamiz
        }
    }

    if (user) {
        currentUser = user;
        localStorage.setItem('current_user', JSON.stringify(currentUser));
        hide('login-section');
        getEl('login-form').reset();
        
        if (user.role === 'admin') renderAdminPanel();
        else if (user.role === 'director') renderDirectorPanel();
        else if (user.role === 'teacher') renderTeacherPanel();
        else if (user.role === 'student') renderStudentPanel();
    } else {
        showAlert("Login yoki parol noto'g'ri!");
    }
});

function logout() {
    currentUser = null;
    closeChat(); // Chat oynasini yopish
    localStorage.removeItem('current_user');
    hide('admin-panel');
    hide('director-panel');
    hide('teacher-panel');
    hide('student-panel');
    show('login-section');
}

// Sahifa yuklanganda sessiyani tekshirish
window.addEventListener('DOMContentLoaded', () => {
    if (currentUser) {
        hide('login-section');
        if (currentUser.role === 'admin') renderAdminPanel();
        else if (currentUser.role === 'director') renderDirectorPanel();
        else if (currentUser.role === 'teacher') renderTeacherPanel();
        else if (currentUser.role === 'student') renderStudentPanel();
    }
});

// --- REYTING TIZIMI ---

function renderTopStudents(containerId, schoolId = null) {
    let students = [...db.students]; // Nusxa olish

    if (schoolId) {
        // Maktabga tegishli sinflarni topish
        const schoolClassIds = db.classes
            .filter(c => c.schoolId === schoolId)
            .map(c => c.id);
        
        // Shu sinflardagi o'quvchilarni filtrlash
        students = students.filter(s => schoolClassIds.includes(s.classId));
    }

    // Coin bo'yicha kamayish tartibida saralash
    students.sort((a, b) => b.coins - a.coins);

    // Top 5 talikni olish
    const topStudents = students.slice(0, 5);

    const container = getEl(containerId);
    if (!container) return;

    if (topStudents.length === 0) {
        container.innerHTML = "<p>O'quvchilar yo'q</p>";
        return;
    }

    let html = `<table><thead><tr><th>#</th><th>F.I.O</th><th>Sinf</th><th>Coin</th></tr></thead><tbody>`;

    topStudents.forEach((s, index) => {
        const cls = db.classes.find(c => c.id == s.classId);
        const className = cls ? cls.name : '-';
        const rank = index === 0 ? '🥇' : (index === 1 ? '🥈' : (index === 2 ? '🥉' : index + 1));
        const avatar = s.avatar || `https://ui-avatars.com/api/?name=${s.name}+${s.surname}&background=random&size=30`;
        
        html += `<tr><td>${rank}</td><td><img src="${avatar}" style="width: 30px; height: 30px; border-radius: 50%; vertical-align: middle; margin-right: 8px;"> ${s.surname} ${s.name}</td><td>${className}</td><td><strong>${s.coins}</strong> 🪙</td></tr>`;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
}

function renderClassTopStudents(containerId, classId) {
    const students = db.students.filter(s => s.classId == classId);
    // Coin bo'yicha saralash
    students.sort((a, b) => b.coins - a.coins);
    const top3 = students.slice(0, 3);

    const container = getEl(containerId);
    if (!container) return;
    
    if (top3.length === 0) {
        container.innerHTML = '';
        return;
    }

    let html = `<h4 style="color: #d35400; margin-bottom: 10px;">🏆 Sinf Peshqadamlari (Top 3)</h4>
                <div style="display: flex; gap: 10px; margin-bottom: 20px; flex-wrap: wrap;">`;

    top3.forEach((s, idx) => {
        const colors = ['#ffd700', '#c0c0c0', '#cd7f32']; // Oltin, Kumush, Bronza
        const bg = idx === 0 ? '#fff9c4' : (idx === 1 ? '#f5f5f5' : '#ffe0b2');
        const avatar = s.avatar || `https://ui-avatars.com/api/?name=${s.name}+${s.surname}&background=random&size=60`;
        html += `<div style="flex: 1; min-width: 120px; background: ${bg}; padding: 10px; border-radius: 8px; border: 2px solid ${colors[idx]}; text-align: center; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                    <div style="font-size: 24px;">${idx === 0 ? '🥇' : (idx === 1 ? '🥈' : '🥉')}</div>
                    <img src="${avatar}" style="width: 60px; height: 60px; border-radius: 50%; object-fit: cover; margin: 5px 0; border: 2px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.1);">
                    <div style="font-weight: bold; margin: 5px 0; font-size: 14px;">${s.name} ${s.surname}</div>
                    <div style="color: #2c3e50; font-weight: bold;">${s.coins} 🪙</div>
                 </div>`;
    });
    html += `</div>`;
    container.innerHTML = html;
}

// --- YANGILIKLAR (E'LONLAR) ---

function addNews() {
    const title = getEl('news-title').value;
    const content = getEl('news-content').value;

    if (!title || !content) return showAlert("Sarlavha va matnni kiriting!");

    db.news.unshift({
        id: Date.now(),
        title,
        content,
        date: new Date().toLocaleDateString(),
        author: currentUser.name
    });
    saveData();
    showAlert("Yangilik qo'shildi!");
    getEl('news-title').value = '';
    getEl('news-content').value = '';
    renderNews('admin-news-list', true);
}

function deleteNews(id) {
    if (confirm("O'chirilsinmi?")) {
        db.news = db.news.filter(n => n.id != id);
        saveData();
        renderNews('admin-news-list', true);
    }
}

function renderNews(containerId, canManage = false) {
    const container = getEl(containerId);
    if (!container) return;

    if (db.news.length === 0) {
        container.innerHTML = "<p style='color: #888;'>Hozircha yangiliklar yo'q</p>";
        return;
    }

    container.innerHTML = db.news.map(n => `
        <div style="border-bottom: 1px solid #eee; padding: 15px 0;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <h4 style="margin:0 0 5px 0; color: #2b2d42;">${n.title}</h4>
                    <small style="color: #888;">📅 ${n.date} | ✍️ ${n.author}</small>
                </div>
                ${canManage ? `<button class="coin-btn" style="background-color: #e74c3c; width: 28px; height: 28px; font-size: 12px;" onclick="deleteNews(${n.id})" title="O'chirish">🗑️</button>` : ''}
            </div>
            <p style="margin: 8px 0 0 0; color: #555; line-height: 1.5;">${n.content}</p>
        </div>
    `).join('');
}

// --- 1. BOSH ADMIN PANELI ---

function renderAdminPanel() {
    show('admin-panel');
    const content = getEl('admin-content');

    // Statistikani hisoblash
    const totalStudents = db.students.length;
    const totalTeachers = db.users.filter(u => u.role === 'teacher').length;
    const totalCoins = db.students.reduce((acc, s) => acc + (s.coins || 0), 0);

    content.innerHTML = `
        <div class="grid-2" style="margin-bottom: 20px;">
            <div class="section-box" style="text-align: center; background: #4361ee; color: white;">
                <h3 style="color: white;">Jami O'quvchilar</h3>
                <div style="font-size: 40px; font-weight: bold;">${totalStudents}</div>
            </div>
            <div class="section-box" style="text-align: center; background: #7209b7; color: white;">
                <h3 style="color: white;">Jami O'qituvchilar</h3>
                <div style="font-size: 40px; font-weight: bold;">${totalTeachers}</div>
            </div>
            <div class="section-box" style="text-align: center; background: #f72585; color: white;">
                <h3 style="color: white;">Jami Coinlar</h3>
                <div style="font-size: 40px; font-weight: bold;">${totalCoins} 🪙</div>
            </div>
        </div>
        <div class="section-box" style="margin-bottom: 20px;">
            <h3>📢 Yangiliklar va E'lonlar</h3>
            <input type="text" id="news-title" placeholder="Sarlavha">
            <textarea id="news-content" placeholder="E'lon matni..." style="width: 100%; padding: 12px; border: 2px solid #e9ecef; border-radius: 8px; margin: 10px 0; box-sizing: border-box; font-family: inherit; resize: vertical; min-height: 80px;"></textarea>
            <button onclick="addNews()">E'lon qilish</button>
            <div id="admin-news-list" style="margin-top: 15px; max-height: 400px; overflow-y: auto;"></div>
        </div>
        <div class="grid-2">
            <div class="section-box">
                <h3>Direktor Qo'shish</h3>
                <input type="text" id="admin-dir-login" placeholder="Direktor Logini">
                <input type="text" id="admin-dir-pass" placeholder="Direktor Paroli">
                <input type="text" id="admin-school-name" placeholder="Maktab Nomi">
                <button onclick="addDirector()">Qo'shish</button>
            </div>
            <div class="section-box">
                <h3>Mavjud Maktablar</h3>
                <ul id="admin-school-list"></ul>
            </div>
        </div>
        <div class="grid-2" style="margin-top: 20px;">
            <div class="section-box">
                <h3>Top O'quvchilar (Global)</h3>
                <div id="admin-top-students"></div>
            </div>
            <div class="section-box">
                <h3>Barcha Sinflar</h3>
                <div id="admin-all-classes"></div>
            </div>
        </div>
        <div class="section-box" style="margin-top: 20px;">
            <h3>Barcha O'qituvchilar</h3>
            <div id="admin-all-teachers"></div>
        </div>
    `;
    updateAdminSchoolList();
    renderAllClassesForAdmin();
    renderTopStudents('admin-top-students');
    renderAllTeachersForAdmin();
    renderNews('admin-news-list', true);
}

function addDirector() {
    const login = getEl('admin-dir-login').value;
    const pass = getEl('admin-dir-pass').value;
    const schoolName = getEl('admin-school-name').value;

    if (!login || !pass || !schoolName) return showAlert("Barcha maydonlarni to'ldiring!");

    if (isCredentialTaken(login, pass)) {
        return showAlert("Bunday login/parol mavjud. Iltimos boshqasini kiriting.");
    }

    // Yangi maktab va direktor yaratish
    const newSchool = { id: Date.now(), name: schoolName, directorLogin: login };
    db.schools.push(newSchool);

    db.users.push({
        id: Date.now(),
        role: 'director',
        login: login,
        password: pass,
        schoolId: newSchool.id,
        name: 'Direktor'
    });

    saveData();
    showAlert("Direktor va Maktab muvaffaqiyatli qo'shildi!");
    updateAdminSchoolList();
    
    // Inputlarni tozalash
    getEl('admin-dir-login').value = '';
    getEl('admin-dir-pass').value = '';
    getEl('admin-school-name').value = '';
}

function deleteSchool(schoolId) {
    if (confirm("Haqiqatan ham bu maktabni va unga tegishli barcha ma'lumotlarni (sinflar, o'quvchilar, o'qituvchilar) o'chirmoqchimisiz?")) {
        const schoolIndex = db.schools.findIndex(s => s.id == schoolId);
        if (schoolIndex === -1) return;
        
        // Maktabni o'chirish
        db.schools.splice(schoolIndex, 1);

        // Shu maktabga tegishli sinflarni topish
        const schoolClasses = db.classes.filter(c => c.schoolId == schoolId);
        const schoolClassIds = schoolClasses.map(c => c.id);

        // O'chiriladigan userlar (Direktor, O'qituvchilar) IDlarini olish
        const schoolUsers = db.users.filter(u => u.schoolId == schoolId);
        const schoolUserIds = schoolUsers.map(u => u.id);

        // O'chiriladigan o'quvchilar IDlarini olish
        const schoolStudents = db.students.filter(s => schoolClassIds.includes(s.classId));
        const schoolStudentIds = schoolStudents.map(s => s.id);

        // Sinflarni o'chirish
        db.classes = db.classes.filter(c => c.schoolId != schoolId);

        // O'quvchilarni o'chirish
        db.students = db.students.filter(s => !schoolClassIds.includes(s.classId));

        // Guruhlarni o'chirish
        db.groups = db.groups.filter(g => !schoolClassIds.includes(g.classId));

        // O'qituvchilar va Direktorni o'chirish
        db.users = db.users.filter(u => u.schoolId != schoolId);

        // Davomatni o'chirish
        db.attendance = db.attendance.filter(a => !schoolClassIds.includes(a.classId));

        // Xabarlarni o'chirish (Userlar va O'quvchilar)
        const allDeletedIds = [...schoolUserIds, ...schoolStudentIds];
        db.messages = db.messages.filter(m => !allDeletedIds.includes(m.senderId) && !allDeletedIds.includes(m.receiverId));

        saveData();
        showAlert("Maktab va barcha ma'lumotlar o'chirildi!");
        renderAdminPanel(); // Statistikani va ro'yxatlarni yangilash
    }
}

function updateAdminSchoolList() {
    const list = getEl('admin-school-list');
    list.innerHTML = db.schools.map(s => `
        <li style="display: flex; justify-content: space-between; align-items: center;">
            <span>${s.name} (Direktor: ${s.directorLogin})</span>
            <button class="coin-btn" style="background-color: #e74c3c; width: 28px; height: 28px; font-size: 12px; margin: 0;" onclick="deleteSchool(${s.id})" title="O'chirish">🗑️</button>
        </li>
    `).join('');
}

function renderAllClassesForAdmin() {
    const container = getEl('admin-all-classes');
    if (db.classes.length === 0) {
        container.innerHTML = "<p>Hozircha sinflar yo'q.</p>";
        return;
    }
    
    // Admin barcha sinflarni ko'radi va coin qo'sha oladi
    // Oddiylik uchun sinflar ro'yxatini chiqaramiz, bosganda ichiga kiradi
    container.innerHTML = db.classes.map(c => `
        <div class="class-item" style="display: flex; justify-content: space-between; align-items: center; cursor: default;">
            <span onclick="openClassView('${c.id}', 'admin')" style="flex-grow: 1; cursor: pointer;">${c.name} (Maktab ID: ${c.schoolId})</span>
            <button class="coin-btn" style="background-color: #e74c3c; margin: 0;" onclick="deleteClass('${c.id}')" title="O'chirish">🗑️</button>
        </div>
    `).join('');
}

function renderAllTeachersForAdmin() {
    const container = getEl('admin-all-teachers');
    const teachers = db.users.filter(u => u.role === 'teacher');

    if (teachers.length === 0) {
        container.innerHTML = "<p>O'qituvchilar yo'q.</p>";
        return;
    }

    let html = `<table><thead><tr><th>F.I.O</th><th>Fan</th><th>Maktab</th><th>Login</th></tr></thead><tbody>`;

    teachers.forEach(t => {
        const school = db.schools.find(s => s.id === t.schoolId);
        const schoolName = school ? school.name : "Noma'lum";
        html += `<tr><td>${t.name}</td><td>${t.subject}</td><td>${schoolName}</td><td>${t.login}</td></tr>`;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
}

// --- 2. DIREKTOR PANELI ---

function renderDirectorPanel() {
    show('director-panel');
    const school = db.schools.find(s => s.id === currentUser.schoolId);
    getEl('director-school-name').textContent = school ? school.name : "Maktab";

    const content = getEl('director-content');
    content.innerHTML = `
        <div class="section-box" style="margin-bottom: 20px;">
            <h3>📢 Yangiliklar</h3>
            <div id="director-news-list" style="max-height: 300px; overflow-y: auto;"></div>
        </div>
        <div class="grid-2">
            <div class="section-box">
                <h3>O'qituvchi Qo'shish</h3>
                <input type="text" id="dir-t-subject" placeholder="Fan">
                <input type="text" id="dir-t-name" placeholder="Ism Familiya Otasining ismi">
                <input type="text" id="dir-t-login" placeholder="Login">
                <input type="text" id="dir-t-pass" placeholder="Parol">
                <button onclick="addTeacher()">O'qituvchini Saqlash</button>
            </div>
            <div class="section-box">
                <h3>Sinf Qo'shish</h3>
                <input type="text" id="dir-c-name" placeholder="Sinf nomi (masalan: 5-A)">
                <button onclick="addClass()">Sinf Qo'shish</button>
                <div id="director-class-list" style="margin-top:10px;"></div>
            </div>
        </div>
        <div class="section-box" style="margin-top: 20px;">
            <h3>O'qituvchilar Ro'yxati (Boshqaruv)</h3>
            <div id="director-teachers-list"></div>
        </div>
        <div class="section-box" style="margin-top: 20px;">
            <h3>Maktab Reytingi (Top 5)</h3>
            <div id="director-top-students"></div>
        </div>
        <div id="class-details-view" style="margin-top: 20px;"></div>
    `;
    updateDirectorClassList();
    renderDirectorTeachersList();
    renderTopStudents('director-top-students', currentUser.schoolId);
    renderNews('director-news-list', false);
}

function addTeacher() {
    const subject = getEl('dir-t-subject').value;
    const name = getEl('dir-t-name').value;
    const login = getEl('dir-t-login').value;
    const pass = getEl('dir-t-pass').value;

    if (!subject || !name || !login || !pass) return showAlert("Barcha maydonlarni to'ldiring!");

    if (isCredentialTaken(login, pass)) {
        return showAlert("Bunday login/parol mavjud.");
    }

    db.users.push({
        id: Date.now(),
        role: 'teacher',
        login: login,
        password: pass,
        name: name,
        subject: subject,
        schoolId: currentUser.schoolId
    });

    saveData();
    showAlert("O'qituvchi qo'shildi!");
    // Tozalash
    getEl('dir-t-subject').value = '';
    getEl('dir-t-name').value = '';
    getEl('dir-t-login').value = '';
    getEl('dir-t-pass').value = '';
}

function addClass() {
    const name = getEl('dir-c-name').value;
    if (!name) return showAlert("Sinf nomini kiriting!");

    const classId = Date.now() + Math.random();

    db.classes.push({
        id: classId, // Unikal ID
        name: name,
        schoolId: currentUser.schoolId,
        teacherLogins: []
    });

    // Guruhlar yaratish
    db.groups.push({ id: 'g_gen_' + classId, name: name + ' - Umumiy', classId: classId, type: 'general' });
    db.groups.push({ id: 'g_stu_' + classId, name: name + ' - O\'quvchilar', classId: classId, type: 'students' });

    saveData();
    showAlert("Sinf qo'shildi!");
    getEl('dir-c-name').value = '';
    updateDirectorClassList();
}

function updateDirectorClassList() {
    const listDiv = getEl('director-class-list');
    // Faqat shu maktab sinflari
    const myClasses = db.classes.filter(c => c.schoolId === currentUser.schoolId);
    
    listDiv.innerHTML = myClasses.map(c => `
        <div class="class-item" style="display: flex; justify-content: space-between; align-items: center; cursor: default;">
            <span onclick="openClassView('${c.id}', 'director')" style="flex-grow: 1; cursor: pointer;">${c.name}</span>
            <button class="coin-btn" style="background-color: #e74c3c; margin: 0;" onclick="deleteClass('${c.id}')" title="O'chirish">🗑️</button>
        </div>
    `).join('');
}

function deleteClass(classId) {
    if (confirm("Haqiqatan ham bu sinfni o'chirmoqchimisiz? Ichidagi barcha o'quvchilar ham o'chib ketadi!")) {
        const index = db.classes.findIndex(c => c.id == classId);
        if (index !== -1) {
            // O'chiriladigan o'quvchilar va guruhlar IDlarini olish
            const classStudents = db.students.filter(s => s.classId == classId);
            const classStudentIds = classStudents.map(s => s.id);
            const groupIds = db.groups.filter(g => g.classId == classId).map(g => g.id);

            db.classes.splice(index, 1);
            
            // Sinf o'quvchilarini o'chirish
            db.students = db.students.filter(s => s.classId != classId);
            
            // Guruhlarni o'chirish
            db.groups = db.groups.filter(g => g.classId != classId);

            // Xabarlarni o'chirish (O'quvchilar va Guruh chatlari)
            db.messages = db.messages.filter(m => 
                !classStudentIds.includes(m.senderId) && !classStudentIds.includes(m.receiverId) && !groupIds.includes(m.receiverId)
            );
            // Davomatni o'chirish
            db.attendance = db.attendance.filter(a => a.classId != classId);

            saveData();
            showAlert("Sinf o'chirildi!");
            
            if (currentUser.role === 'admin') {
                renderAdminPanel();
            } else if (currentUser.role === 'director') {
                updateDirectorClassList();
                getEl('class-details-view').innerHTML = '';
                renderTopStudents('director-top-students', currentUser.schoolId);
            }
        }
    }
}

function renderDirectorTeachersList() {
    const container = getEl('director-teachers-list');
    const teachers = db.users.filter(u => u.role === 'teacher' && u.schoolId === currentUser.schoolId);

    if (teachers.length === 0) {
        container.innerHTML = "<p>O'qituvchilar yo'q</p>";
        return;
    }

    let html = `<table>
        <thead>
            <tr>
                <th>#</th>
                <th>F.I.O</th>
                <th>Fan</th>
                <th>Login</th>
                <th>Parol</th>
                <th>Amallar</th>
            </tr>
        </thead>
        <tbody>`;
    
    teachers.forEach((t, index) => {
        html += `
            <tr>
                <td>${index + 1}</td>
                <td>${t.name}</td>
                <td>${t.subject}</td>
                <td>${t.login}</td>
                <td>${t.password}</td>
                <td>
                    <button class="coin-btn" style="background-color: #f39c12;" onclick="editTeacher('${t.login}')" title="Tahrirlash">✏️</button>
                    <button class="coin-btn" style="background-color: #e74c3c;" onclick="deleteTeacher('${t.login}')" title="O'chirish">🗑️</button>
                </td>
            </tr>
        `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
}

function deleteTeacher(login) {
    if (confirm("Haqiqatan ham bu o'qituvchini o'chirmoqchimisiz?")) {
        const index = db.users.findIndex(u => u.login === login);
        if (index !== -1) {
            const teacherId = db.users[index].id;
            db.users.splice(index, 1);
            
            // Xabarlarni o'chirish
            db.messages = db.messages.filter(m => m.senderId != teacherId && m.receiverId != teacherId);

            saveData();
            showAlert("O'qituvchi o'chirildi!");
            renderDirectorTeachersList();
        }
    }
}

function editTeacher(login) {
    const teacher = db.users.find(u => u.login === login);
    if (!teacher) return;

    const newName = prompt("O'qituvchi ismini kiriting:", teacher.name);
    const newSubject = prompt("Fan nomini kiriting:", teacher.subject);
    const newPassword = prompt("Yangi parol:", teacher.password);

    if (newName && newSubject && newPassword) {
        teacher.name = newName.trim();
        teacher.subject = newSubject.trim();
        teacher.password = newPassword.trim();
        saveData();
        showAlert("O'qituvchi ma'lumotlari yangilandi!");
        renderDirectorTeachersList();
    }
}

// --- 3. SINF SAHIFASI (Umumiy logika) ---

function openClassView(classId, viewRole) {
    // viewRole: 'admin', 'director', 'teacher'
    const cls = db.classes.find(c => c.id == classId); // ID string/number bo'lishi mumkin
    if (!cls) return;

    let containerId = '';
    if (viewRole === 'admin') containerId = 'admin-all-classes'; // Admin uchun alohida joy qilmadik, ustiga yozamiz yoki modal ochish kerak. Oddiylik uchun admin panel ichida ochamiz.
    if (viewRole === 'director') containerId = 'class-details-view';
    if (viewRole === 'teacher') containerId = 'teacher-class-view';

    // Admin uchun vaqtinchalik yechim: Admin panelni tozalab sinfni ko'rsatamiz
    if (viewRole === 'admin') {
        containerId = 'admin-content';
    }

    const container = getEl(containerId);
    
    let html = `
        <div class="section-box class-detail-box">
            <h3>Sinf: ${cls.name} <button onclick="${viewRole === 'admin' ? 'renderAdminPanel()' : (viewRole === 'director' ? 'renderDirectorPanel()' : 'renderTeacherPanel()')}" class="btn-back">Orqaga</button></h3>
            
            ${viewRole === 'director' ? `
            <div class="grid-2">
                <div>
                    <h4>O'qituvchi biriktirish</h4>
                    <input type="text" id="assign-t-subject" placeholder="Fan">
                    <input type="text" id="assign-t-login" placeholder="O'qituvchi Logini">
                    <input type="text" id="assign-t-pass" placeholder="O'qituvchi Paroli">
                    <button onclick="assignTeacherToClass('${cls.id}')">Biriktirish</button>
                </div>
                <div>
                    <h4>O'quvchi qo'shish</h4>
                    <input type="text" id="add-s-name" placeholder="Ism">
                    <input type="text" id="add-s-surname" placeholder="Familiya">
                    <input type="text" id="add-s-father" placeholder="Otasining ismi">
                    <input type="text" id="add-s-login" placeholder="Login">
                    <input type="text" id="add-s-pass" placeholder="Parol">
                    <button onclick="addStudentToClass('${cls.id}', 'director')">Qo'shish</button>
                </div>
            </div>
            ` : ''}

            ${viewRole === 'teacher' ? `
            <div style="margin-bottom: 20px; padding: 15px; background: #f8f9fa; border-radius: 8px;">
                <h4>O'quvchi qo'shish</h4>
                <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                    <input type="text" id="add-s-name" placeholder="Ism" style="flex: 1; margin: 0;">
                    <input type="text" id="add-s-surname" placeholder="Familiya" style="flex: 1; margin: 0;">
                    <input type="text" id="add-s-father" placeholder="Otasining ismi" style="flex: 1; margin: 0;">
                    <input type="text" id="add-s-login" placeholder="Login" style="flex: 1; margin: 0;">
                    <input type="text" id="add-s-pass" placeholder="Parol" style="flex: 1; margin: 0;">
                    <button onclick="addStudentToClass('${cls.id}', 'teacher')" style="width: auto; margin: 0;">Qo'shish</button>
                </div>
            </div>
            ` : ''}

            ${viewRole === 'teacher' ? `
            <div class="section-box" style="margin-bottom: 20px;">
                <h4>Davomat</h4>
                <div style="display: flex; gap: 10px; align-items: center; margin-bottom: 10px;">
                    <input type="date" id="attendance-date" value="${new Date().toLocaleDateString('en-CA')}" style="width: auto; margin: 0;">
                    <button onclick="loadAttendance('${cls.id}')" style="width: auto; margin: 0;">Yuklash</button>
                </div>
                <div id="attendance-list-${cls.id}"></div>
                <button onclick="saveAttendance('${cls.id}')" style="margin-top: 10px;">Davomatni Saqlash</button>
            </div>
            ` : ''}

            <!-- Sinf bo'yicha Top Reyting -->
            <div id="class-top-students-${cls.id}"></div>

            <h4>Sinf Reytingi (To'liq Jadval)</h4>
            <table>
                <thead>
                    <tr>
                        <th>O'rin</th>
                        <th>F.I.O</th>
                        <th>Login</th>
                        <th>Parol</th>
                        <th>Coin</th>
                        <th>Amallar</th>
                    </tr>
                </thead>
                <tbody id="student-list-body-${cls.id}">
                    ${renderStudentRows(cls.id, viewRole)}
                </tbody>
            </table>
        </div>
    `;
    container.innerHTML = html;
    renderClassTopStudents(`class-top-students-${cls.id}`, cls.id);
    if (viewRole === 'teacher') {
        loadAttendance(cls.id);
    }
}

function renderStudentRows(classId, viewRole) {
    const students = db.students.filter(s => s.classId == classId);
    // Coin bo'yicha kamayish tartibida saralash (Reyting)
    students.sort((a, b) => b.coins - a.coins);

    if (students.length === 0) return '<tr><td colspan="4">O\'quvchilar yo\'q</td></tr>';

    return students.map((s, index) => `
        ${(() => { const avatar = s.avatar || `https://ui-avatars.com/api/?name=${s.name}+${s.surname}&background=random&size=30`; return ''; })()}
        <tr>
            <td>${index + 1}</td>
            <td><img src="${s.avatar || `https://ui-avatars.com/api/?name=${s.name}+${s.surname}&background=random&size=30`}" style="width: 30px; height: 30px; border-radius: 50%; vertical-align: middle; margin-right: 8px;"> ${s.surname} ${s.name} ${s.fatherName}</td>
            <td>${s.login || '-'}</td>
            <td>${s.password || '-'}</td>
            <td><strong>${s.coins}</strong> 🪙</td>
            <td>
                ${viewRole !== 'director' ? `
                <button class="coin-btn btn-plus" onclick="updateCoin('${s.id}', 1, '${classId}', '${viewRole}')">+1</button>
                <button class="coin-btn btn-minus" onclick="updateCoin('${s.id}', -1, '${classId}', '${viewRole}')">-1</button>
                ` : ''}
                ${viewRole === 'teacher' ? `<button class="coin-btn" style="background-color: #4361ee;" onclick="openChat('${s.id}')" title="Chat">💬</button>` : ''}
                <button class="coin-btn" style="background-color: #636e72;" onclick="deleteStudent('${s.id}', '${classId}', '${viewRole}')" title="O'chirish">🗑️</button>
            </td>
        </tr>
    `).join('');
}

function assignTeacherToClass(classId) {
    const login = getEl('assign-t-login').value;
    const pass = getEl('assign-t-pass').value;
    
    // O'qituvchini tekshirish
    const teacher = db.users.find(u => u.role === 'teacher' && u.login === login && u.password === pass);
    
    if (!teacher) return showAlert("Bunday o'qituvchi topilmadi!");

    const cls = db.classes.find(c => c.id == classId);
    if (!cls.teacherLogins.includes(login)) {
        cls.teacherLogins.push(login);
        saveData();
        showAlert("O'qituvchi sinfga biriktirildi!");
    } else {
        showAlert("Bu o'qituvchi allaqachon biriktirilgan.");
    }
}

function addStudentToClass(classId, viewRole) {
    const name = getEl('add-s-name').value;
    const surname = getEl('add-s-surname').value;
    const father = getEl('add-s-father').value;
    const login = getEl('add-s-login').value;
    const pass = getEl('add-s-pass').value;

    if (!name || !surname || !login || !pass) return showAlert("Barcha maydonlarni to'ldiring!");
    if (isCredentialTaken(login, pass)) return showAlert("Bu login/parol band!");

    db.students.push({
        id: Date.now() + Math.random(),
        name, surname, fatherName: father,
        classId: classId,
        coins: 0,
        login: login,
        password: pass
    });

    saveData();
    showAlert("O'quvchi qo'shildi!");
    openClassView(classId, viewRole); // Ro'yxatni yangilash
}

function loadAttendance(classId) {
    const dateInput = getEl('attendance-date');
    if (!dateInput) return;
    const date = dateInput.value;
    
    const students = db.students.filter(s => s.classId == classId);
    students.sort((a, b) => a.surname.localeCompare(b.surname));

    const container = getEl(`attendance-list-${classId}`);
    
    let html = `<table>
        <thead>
            <tr>
                <th>F.I.O</th>
                <th style="text-align: center;">Keldi</th>
                <th style="text-align: center;">Kelmadi</th>
            </tr>
        </thead>
        <tbody>`;

    students.forEach(s => {
        const record = db.attendance.find(a => a.date === date && a.studentId == s.id && a.classId == classId);
        const isPresent = record ? record.status === 'present' : true; 
        const isAbsent = record ? record.status === 'absent' : false;

        html += `
            <tr>
                <td>${s.surname} ${s.name}</td>
                <td style="text-align: center;"><input type="radio" name="att-${s.id}" value="present" ${isPresent ? 'checked' : ''}></td>
                <td style="text-align: center;"><input type="radio" name="att-${s.id}" value="absent" ${isAbsent ? 'checked' : ''}></td>
            </tr>
        `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
}

function saveAttendance(classId) {
    const date = getEl('attendance-date').value;
    if (!date) return showAlert("Sanani tanlang!");

    const students = db.students.filter(s => s.classId == classId);
    
    students.forEach(s => {
        const radios = document.getElementsByName(`att-${s.id}`);
        let status = 'present';
        for (const r of radios) {
            if (r.checked) {
                status = r.value;
                break;
            }
        }

        // Eski yozuvni o'chirish
        const existingIndex = db.attendance.findIndex(a => a.date === date && a.studentId == s.id && a.classId == classId);
        if (existingIndex !== -1) {
            db.attendance.splice(existingIndex, 1);
        }

        // Yangi yozuv
        db.attendance.push({
            date: date,
            studentId: s.id,
            classId: classId,
            status: status
        });
    });

    saveData();
    showAlert("Davomat saqlandi!");
}

function deleteStudent(studentId, classId, viewRole) {
    if (confirm("Haqiqatan ham bu o'quvchini o'chirmoqchimisiz?")) {
        const index = db.students.findIndex(s => s.id == studentId);
        if (index !== -1) {
            db.students.splice(index, 1);
            
            // Xabarlarni va Davomatni o'chirish
            db.messages = db.messages.filter(m => m.senderId != studentId && m.receiverId != studentId);
            db.attendance = db.attendance.filter(a => a.studentId != studentId);

            saveData();
            showAlert("O'quvchi o'chirildi!");
            
            // Ro'yxatni yangilash
            const tbody = getEl(`student-list-body-${classId}`);
            if (tbody) tbody.innerHTML = renderStudentRows(classId, viewRole);
            
            // Reytinglarni yangilash
            if (getEl('admin-top-students')) renderTopStudents('admin-top-students');
            if (getEl('director-top-students') && currentUser) renderTopStudents('director-top-students', currentUser.schoolId);
            if (getEl('teacher-top-students') && currentUser) renderTopStudents('teacher-top-students', currentUser.schoolId);
            if (getEl(`class-top-students-${classId}`)) renderClassTopStudents(`class-top-students-${classId}`, classId);
        }
    }
}

function updateCoin(studentId, amount, classId, viewRole) {
    const student = db.students.find(s => s.id == studentId);
    if (student) {
        student.coins += amount;
        saveData();
        // Jadvalni yangilash
        const tbody = getEl(`student-list-body-${classId}`);
        if (tbody) tbody.innerHTML = renderStudentRows(classId, viewRole);
        
        // Reytinglarni yangilash
        if (getEl('admin-top-students')) renderTopStudents('admin-top-students');
        if (getEl('director-top-students') && currentUser) renderTopStudents('director-top-students', currentUser.schoolId);
        if (getEl('teacher-top-students') && currentUser) renderTopStudents('teacher-top-students', currentUser.schoolId);
        if (getEl(`class-top-students-${classId}`)) renderClassTopStudents(`class-top-students-${classId}`, classId);
    }
}

// --- 4. O'QITUVCHI PANELI ---

function renderTeacherPanel() {
    show('teacher-panel');
    getEl('teacher-name-display').textContent = `O'qituvchi: ${currentUser.name} (${currentUser.subject})`;
    
    const content = getEl('teacher-content');
    
    // O'qituvchiga biriktirilgan sinflar
    const myClasses = db.classes.filter(c => c.teacherLogins.includes(currentUser.login));
    const myGroups = db.groups.filter(g => myClasses.some(c => c.id == g.classId) && g.type === 'general');

    content.innerHTML = `
        <div class="section-box" style="margin-bottom: 20px;">
            <h3>📢 Yangiliklar</h3>
            <div id="teacher-news-list" style="max-height: 300px; overflow-y: auto;"></div>
        </div>
        <div class="grid-2">
            <div class="section-box">
                <h3>Mening Sinflarim</h3>
                <div id="teacher-class-list">
                    ${myClasses.map(c => `<div class="class-item" onclick="openClassView('${c.id}', 'teacher')">${c.name}</div>`).join('')}
                </div>
            </div>
            <div class="section-box">
                <h3>Sinf Guruhlari</h3>
                <div id="teacher-group-list">
                    ${myGroups.map(g => `<div class="class-item" onclick="openChat('${g.id}', true)">${g.name}</div>`).join('')}
                </div>
            </div>
            <div class="section-box">
                <h3>Top O'quvchilar</h3>
                <div id="teacher-top-students"></div>
            </div>
        </div>
        <div id="teacher-class-view" style="margin-top:20px;"></div>
    `;
    renderTopStudents('teacher-top-students', currentUser.schoolId);
    renderNews('teacher-news-list', false);
}

// --- 5. O'QUVCHI PANELI ---

function renderStudentPanel() {
    show('student-panel');
    getEl('student-name-display').textContent = `O'quvchi: ${currentUser.name} ${currentUser.surname}`;
    
    const content = getEl('student-content');
    const cls = db.classes.find(c => c.id == currentUser.classId);
    const className = cls ? cls.name : "Sinf biriktirilmagan";

    const myGroups = db.groups.filter(g => g.classId == currentUser.classId);
    const avatarUrl = currentUser.avatar || `https://ui-avatars.com/api/?name=${currentUser.name}+${currentUser.surname}&background=random&size=128`;

    content.innerHTML = `
        <div class="section-box" style="margin-bottom: 20px;">
            <h3>📢 Yangiliklar</h3>
            <div id="student-news-list" style="max-height: 300px; overflow-y: auto;"></div>
        </div>
        <div class="grid-2">
            <div class="section-box" style="text-align: center;">
                <h3>Mening Hisobim</h3>
                <div style="margin-bottom: 15px;">
                    <img src="${avatarUrl}" style="width: 100px; height: 100px; border-radius: 50%; object-fit: cover; border: 4px solid #f39c12; box-shadow: 0 5px 15px rgba(0,0,0,0.1);">
                    <br>
                    <input type="file" id="avatar-input" style="display: none;" accept="image/*" onchange="uploadAvatar()">
                    <button onclick="document.getElementById('avatar-input').click()" style="width: auto; margin-top: 10px; font-size: 14px; background-color: #6c757d; color: white;">📷 Rasm yuklash</button>
                </div>
                <div style="font-size: 48px; margin: 10px 0; color: #f39c12;">${currentUser.coins} 🪙</div>
                <p>Sinf: <strong>${className}</strong></p>
            </div>
            <div class="section-box">
                <h3>Guruhlarim</h3>
                <div id="student-group-list">
                    ${myGroups.map(g => `<div class="class-item" onclick="openChat('${g.id}', true)">${g.name}</div>`).join('')}
                </div>
            </div>
            <div class="section-box">
                <h3>Mening O'qituvchilarim</h3>
                <div id="student-teachers"></div>
            </div>
            <div class="section-box">
                <h3>Sinf Reytingi (Top 3)</h3>
                <div id="student-top-rating"></div>
            </div>
        </div>
        <div class="section-box" style="margin-top: 20px;">
            <h3>Sinfdoshlarim</h3>
            <div id="student-classmates"></div>
        </div>
    `;
    
    if (cls) {
        renderClassTopStudents('student-top-rating', cls.id);

        // O'qituvchilar ro'yxati
        const teachers = db.users.filter(u => u.role === 'teacher' && cls.teacherLogins.includes(u.login));
        if (teachers.length > 0) {
            const teachersHtml = `<table><thead><tr><th>F.I.O</th><th>Fan</th><th>Chat</th></tr></thead><tbody>` +
                teachers.map(t => `
                    <tr>
                        <td>${t.name}</td>
                        <td>${t.subject}</td>
                        <td><button class="coin-btn" style="background-color: #4361ee;" onclick="openChat('${t.id}')">💬</button></td>
                    </tr>`).join('') + 
                `</tbody></table>`;
            getEl('student-teachers').innerHTML = teachersHtml;
        } else {
            getEl('student-teachers').innerHTML = '<p>O\'qituvchilar biriktirilmagan</p>';
        }
        
        // Sinfdoshlar ro'yxati
        const students = db.students.filter(s => s.classId == cls.id);
        students.sort((a, b) => b.coins - a.coins);
        
        const classmatesHtml = `<table><thead><tr><th>O'rin</th><th>F.I.O</th><th>Coin</th></tr></thead><tbody>` +
            students.map((s, i) => `
                <tr ${s.id === currentUser.id ? 'style="background-color: #e3f2fd; font-weight: bold;"' : ''}>
                    <td>${i + 1}</td><td>${s.surname} ${s.name}</td><td>${s.coins} 🪙</td>
                </tr>`).join('') + 
            `</tbody></table>`;
        getEl('student-classmates').innerHTML = classmatesHtml;

        // Chat tugmalarini qo'shish (jadvalni qayta chizamiz)
        const classmatesWithChat = `<table><thead><tr><th>O'rin</th><th>F.I.O</th><th>Coin</th><th>Chat</th></tr></thead><tbody>` +
            students.map((s, i) => {
                const sAvatar = s.avatar || `https://ui-avatars.com/api/?name=${s.name}+${s.surname}&background=random&size=30`;
                return `
                <tr ${s.id === currentUser.id ? 'style="background-color: #e3f2fd; font-weight: bold;"' : ''}>
                    <td>${i + 1}</td>
                    <td><img src="${sAvatar}" style="width: 30px; height: 30px; border-radius: 50%; vertical-align: middle; margin-right: 8px;"> ${s.surname} ${s.name}</td>
                    <td>${s.coins} 🪙</td>
                    <td>
                        ${s.id !== currentUser.id ? `<button class="coin-btn" style="background-color: #4361ee;" onclick="openChat('${s.id}')">💬</button>` : '-'}
                    </td>
                </tr>`}).join('') + 
            `</tbody></table>`;
        getEl('student-classmates').innerHTML = classmatesWithChat;
        renderNews('student-news-list', false);
    }
}

function uploadAvatar() {
    const fileInput = getEl('avatar-input');
    if (fileInput.files.length > 0) {
        const file = fileInput.files[0];
        if (file.size > 2 * 1024 * 1024) { // 2MB limit
             alert("Rasm hajmi 2MB dan oshmasligi kerak!");
             return;
        }
        const reader = new FileReader();
        reader.onload = function(e) {
            // Bazada yangilash
            const studentIndex = db.students.findIndex(s => s.id === currentUser.id);
            if (studentIndex !== -1) {
                db.students[studentIndex].avatar = e.target.result;
                currentUser.avatar = e.target.result; // Sessiyani ham yangilash
                saveData();
                localStorage.setItem('current_user', JSON.stringify(currentUser));
                renderStudentPanel(); // Qayta chizish
                showAlert("Profil rasmi yangilandi!");
            }
        };
        reader.readAsDataURL(file);
    }
}

// --- CHAT TIZIMI ---

let currentChatReceiverId = null;
let selectedChatFile = null;
let isCurrentChatGroup = false;

function openChat(receiverId, isGroup = false) {
    currentChatReceiverId = receiverId;
    isCurrentChatGroup = isGroup;

    if (isGroup) {
        const group = db.groups.find(g => g.id == receiverId);
        if (group) {
            getEl('chat-with-name').textContent = group.name;
            show('chat-modal');
            renderChatMessages();
            if (window.chatInterval) clearInterval(window.chatInterval);
            window.chatInterval = setInterval(renderChatMessages, 3000);
            return;
        }
    }

    const receiver = db.students.find(s => s.id == receiverId);
    if (!receiver) {
        // Agar o'quvchi bo'lmasa, o'qituvchi/direktordan qidiramiz
        var userReceiver = db.users.find(u => u.id == receiverId);
        if (userReceiver) {
            getEl('chat-with-name').textContent = `${userReceiver.name} (${userReceiver.role === 'teacher' ? 'O\'qituvchi' : userReceiver.role})`;
            show('chat-modal');
            renderChatMessages();
            if (window.chatInterval) clearInterval(window.chatInterval);
            window.chatInterval = setInterval(renderChatMessages, 3000);
            return;
        }
    }

    if (!receiver) return;

    getEl('chat-with-name').textContent = `${receiver.name} ${receiver.surname}`;
    show('chat-modal');
    renderChatMessages();
    
    // Har 3 sekundda yangilab turish (real vaqt rejimi simulyatsiyasi)
    if (window.chatInterval) clearInterval(window.chatInterval);
    window.chatInterval = setInterval(renderChatMessages, 3000);
}

function closeChat() {
    hide('chat-modal');
    currentChatReceiverId = null;
    isCurrentChatGroup = false;
    selectedChatFile = null;
    getEl('chat-file-input').value = '';
    getEl('file-preview').classList.add('hidden');
    if (window.chatInterval) clearInterval(window.chatInterval);
}

function deleteMessage(msgId) {
    if (confirm("Xabarni o'chirmoqchimisiz?")) {
        const index = db.messages.findIndex(m => m.id == msgId);
        if (index !== -1) {
            db.messages.splice(index, 1);
            saveData();
            renderChatMessages();
        }
    }
}

function renderChatMessages() {
    if (!currentChatReceiverId || !currentUser) return;

    const container = getEl('chat-messages');
    let msgs;

    if (isCurrentChatGroup) {
        msgs = db.messages.filter(m => m.receiverId == currentChatReceiverId);
    } else {
        msgs = db.messages.filter(m => 
            (m.senderId == currentUser.id && m.receiverId == currentChatReceiverId) ||
            (m.senderId == currentChatReceiverId && m.receiverId == currentUser.id)
        );
    }

    msgs.sort((a, b) => a.timestamp - b.timestamp);

    container.innerHTML = msgs.map(m => {
        const isMe = m.senderId == currentUser.id;
        let content = `<div>${m.text}</div>`;
        
        if (m.file) {
            if (m.fileType.startsWith('image/')) {
                content += `<img src="${m.file}" class="chat-image" onclick="window.open(this.src)">`;
            } else {
                content += `<a href="${m.file}" download="file" class="chat-file-link">📎 Fayl yuklash</a>`;
            }
        }

        let senderInfo = '';
        if (isCurrentChatGroup && !isMe) {
            const senderName = getSenderName(m.senderId);
            senderInfo = `<div style="font-size: 10px; color: #666; margin-bottom: 2px;">${senderName}</div>`;
        }

        return `<div class="message ${isMe ? 'sent' : 'received'}">
                    ${senderInfo}
                    ${content}
                    <div style="display: flex; justify-content: flex-end; align-items: center; margin-top: 2px;">
                        <span style="font-size: 10px; opacity: 0.7;">${new Date(m.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                        ${isMe ? `<button class="delete-msg-btn" onclick="deleteMessage(${m.id})" title="O'chirish">🗑️</button>` : ''}
                    </div>
                </div>`;
    }).join('');
    
    // Pastga tushirish
    container.scrollTop = container.scrollHeight;
}

function getSenderName(id) {
    const u = db.users.find(u => u.id == id);
    if (u) return u.name;
    const s = db.students.find(s => s.id == id);
    if (s) return s.name + ' ' + s.surname;
    return 'O\'chirilgan foydalanuvchi';
}

function handleFileSelect() {
    const fileInput = getEl('chat-file-input');
    if (fileInput.files.length > 0) {
        selectedChatFile = fileInput.files[0];
        getEl('file-name').textContent = selectedChatFile.name;
        show('file-preview');
    }
}

function sendMessage() {
    const textInput = getEl('chat-text-input');
    const text = textInput.value.trim();

    if (!text && !selectedChatFile) return;

    const saveMsg = (fileData = null, fileType = null) => {
        db.messages.push({
            id: Date.now(),
            senderId: currentUser.id,
            receiverId: currentChatReceiverId,
            text: text,
            file: fileData,
            fileType: fileType,
            timestamp: Date.now()
        });
        saveData();
        textInput.value = '';
        selectedChatFile = null;
        getEl('chat-file-input').value = '';
        getEl('file-preview').classList.add('hidden');
        renderChatMessages();
    };

    if (selectedChatFile) {
        const reader = new FileReader();
        reader.onload = function(e) {
            saveMsg(e.target.result, selectedChatFile.type);
        };
        // Fayl hajmini tekshirish (10GB)
        if (selectedChatFile.size > 10 * 1024 * 1024 * 1024) {
            alert("Fayl hajmi juda katta! (Max: 10GB)");
            return;
        }
        reader.readAsDataURL(selectedChatFile);
    } else {
        saveMsg();
    }
}