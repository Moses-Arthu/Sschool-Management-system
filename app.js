/* app.js — frontend-only multi-user school management demo
   Data persisted in localStorage under key SMS_V1
*/

// ---------- STORAGE & SEED ----------
const KEY = 'SMS_V1';
function seedData(){
  const seed = {
    users: [
      {id: uid(), username:'admin', password:'12345', role:'admin'},
      {id: uid(), username:'teacher1', password:'teach123', role:'teacher', staff:'T01', subjects:['Mathematics'], classAssigned:'Form1A'},
      {id: uid(), username:'student1', password:'std123', role:'student', studentId:null}
    ],
    students: [
      {id: sid(), name:'Grace Amoah', reg:'S001', cls:'Form1A', parent:'024-1111111', userId:null}
    ],
    teachers: [
      {id: tid(), name:'Mary Opoku', staff:'T01', subjects:['Mathematics']}
    ],
    classes: [
      {id: cid(), name:'Form1A', teacherStaff:'T01'}
    ],
    attendance: {}, // key: date|class => {studentId:true/false}
    exams: [], // {id, name, class, subjects:[], marks:{studentId:{subject:score}} }
    notices: [{id: iid(), title:'Welcome', text:'Demo school system', date: new Date().toISOString()}],
    fees: []
  };

  // link demo user student to actual student
  seed.users.find(u=>u.username==='student1').studentId = seed.students[0].id;
  seed.students[0].userId = seed.users.find(u=>u.username==='student1').id;

  localStorage.setItem(KEY, JSON.stringify(seed));
  return seed;
}
function load(){
  const raw = localStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : seedData();
}
function save(db){ localStorage.setItem(KEY, JSON.stringify(db)); }

function uid(){ return 'u_' + Math.random().toString(36).slice(2,9); }
function sid(){ return 's_' + Math.random().toString(36).slice(2,9); }
function tid(){ return 't_' + Math.random().toString(36).slice(2,9); }
function cid(){ return 'c_' + Math.random().toString(36).slice(2,9); }
function iid(){ return 'n_' + Math.random().toString(36).slice(2,9); }
function examId(){ return 'e_' + Math.random().toString(36).slice(2,9); }

let DB = load();
let CURRENT = null; // logged in user

// ---------- UI refs ----------
const loginView = document.getElementById('loginView');
const dashboardView = document.getElementById('dashboardView');
const currentUserEl = document.getElementById('currentUser');
const menuEl = document.getElementById('menu');

// sections
const SECTIONS = {
  dashboard: document.getElementById('sec-dashboard'),
  users: document.getElementById('sec-users'),
  students: document.getElementById('sec-students'),
  teachers: document.getElementById('sec-teachers'),
  classes: document.getElementById('sec-classes'),
  attendance: document.getElementById('sec-attendance'),
  exams: document.getElementById('sec-exams'),
  report: document.getElementById('sec-report'),
  messages: document.getElementById('sec-messages'),
  settings: document.getElementById('sec-settings')
};

// ---------- LOGIN / REGISTER ----------
document.getElementById('loginForm').addEventListener('submit', e=>{
  e.preventDefault();
  const u = document.getElementById('loginUser').value.trim();
  const p = document.getElementById('loginPass').value;
  const role = document.getElementById('loginRole').value;
  const user = DB.users.find(x=>x.username===u && x.password===p && x.role===role);
  if(!user){ alert('Invalid credentials for selected role'); return; }
  CURRENT = user;
  enterApp();
});

document.getElementById('openRegister').addEventListener('click', ()=>{
  const name = prompt('Create demo user: enter username (e.g. teacher2 or student2)');
  if(!name) return;
  const role = confirm('OK = Teacher, Cancel = Student') ? 'teacher' : 'student';
  const pass = prompt('Password for new user', '12345') || '12345';
  const newUser = {id: uid(), username: name, password: pass, role};
  if(role==='teacher'){
    newUser.staff = 'T' + Math.floor(Math.random()*900 + 100);
    DB.users.push(newUser);
    DB.teachers.push({id: tid(), name: name, staff:newUser.staff, subjects:[]});
  } else {
    DB.users.push(newUser);
    const newStudent = {id: sid(), name: name, reg:'RS'+Math.floor(Math.random()*9000), cls:'', parent:'', userId:newUser.id};
    newUser.studentId = newStudent.id;
    DB.students.push(newStudent);
  }
  save(DB);
  alert('User created. Login with ' + name + '/' + pass);
});

// ---------- ENTER APP (render role menus) ----------
function enterApp(){
  loginView.classList.add('hidden');
  dashboardView.classList.remove('hidden');
  currentUserEl.innerText = `${CURRENT.username} — ${CURRENT.role}`;
  renderMenuForRole(CURRENT.role);
  showSection('dashboard');
  refreshStats();
}

// menu builder
function clearMenu(){ menuEl.innerHTML = ''; }
function addMenuItem(id, label){
  const btn = document.createElement('button'); btn.className='menu-btn'; btn.innerText=label;
  btn.onclick = ()=> showSection(id);
  btn.dataset.id = id;
  menuEl.appendChild(btn);
}

function renderMenuForRole(role){
  clearMenu();
  addMenuItem('dashboard','Dashboard');
  if(role==='admin'){
    addMenuItem('users','Users');
    addMenuItem('students','Students');
    addMenuItem('teachers','Teachers');
    addMenuItem('classes','Classes');
    addMenuItem('attendance','Attendance');
    addMenuItem('exams','Exams & Marks');
    addMenuItem('report','Report Card');
    addMenuItem('messages','Notices');
    addMenuItem('settings','Settings');
  } else if(role==='teacher'){
    addMenuItem('students','Students');
    addMenuItem('attendance','Attendance');
    addMenuItem('exams','Exams & Marks');
    addMenuItem('report','Report Card');
    addMenuItem('messages','Notices');
  } else if(role==='student'){
    addMenuItem('report','My Report');
    addMenuItem('messages','Notices');
  }
  // attach logout etc
}

// section switch
function showSection(id){
  for(const k in SECTIONS) SECTIONS[k].classList.remove('active');
  if(SECTIONS[id]) SECTIONS[id].classList.add('active');
  // refresh content for some sections
  if(id==='students') renderStudents();
  if(id==='teachers') renderTeachers();
  if(id==='classes') renderClasses();
  if(id==='attendance') prepareAttendance();
  if(id==='exams') renderExams();
  if(id==='report') prepareReport();
  if(id==='messages') renderNoticesAdmin();
  if(id==='users') renderUsers();
}

// ---------- DASHBOARD ----------
function refreshStats(){
  document.getElementById('statStudents').innerText = DB.students.length;
  document.getElementById('statTeachers').innerText = DB.teachers.length;
  document.getElementById('statClasses').innerText = DB.classes.length;
  document.getElementById('statExams').innerText = DB.exams.length;
  renderNotices();
}
function renderNotices(){
  const ul = document.getElementById('noticeList'); ul.innerHTML='';
  DB.notices.slice().reverse().slice(0,5).forEach(n=>{
    const li = document.createElement('li'); li.innerHTML = `<strong>${n.title}</strong> — ${n.text} <div class="muted">${new Date(n.date).toLocaleString()}</div>`;
    ul.appendChild(li);
  });
}

// ---------- USERS (admin) ----------
document.getElementById('userForm').addEventListener('submit', e=>{
  e.preventDefault();
  const u = document.getElementById('uUsername').value.trim();
  const p = document.getElementById('uPassword').value || '12345';
  const r = document.getElementById('uRole').value;
  if(DB.users.find(x=>x.username===u)) return alert('Username taken');
  const newU = {id: uid(), username:u, password:p, role:r};
  DB.users.push(newU); save(DB); renderUsers();
});
function renderUsers(){
  const tbody = document.querySelector('#usersTable tbody'); tbody.innerHTML='';
  DB.users.forEach((u,i)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i+1}</td><td>${u.username}</td><td>${u.role}</td><td><button data-id="${u.id}" class="delU">Delete</button></td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll('.delU').forEach(b=>{
    b.onclick = ()=> { if(confirm('Delete user?')){ DB.users = DB.users.filter(x=>x.id!==b.dataset.id); save(DB); renderUsers(); } };
  });
}

// ---------- STUDENTS ----------
document.getElementById('stuForm').addEventListener('submit', e=>{
  e.preventDefault();
  const name = document.getElementById('stuName').value.trim();
  const reg = document.getElementById('stuReg').value.trim();
  const cls = document.getElementById('stuClass').value.trim();
  const parent = document.getElementById('stuParent').value.trim();
  const newS = {id: sid(), name, reg, cls, parent, userId:null};
  DB.students.push(newS); save(DB); document.getElementById('stuForm').reset(); renderStudents(); refreshStats(); populateSelects();
});
function renderStudents(filter=''){
  const tbody = document.querySelector('#studentsTable tbody'); tbody.innerHTML='';
  const list = DB.students.filter(s=> s.name.toLowerCase().includes(filter.toLowerCase()) || (s.reg||'').toLowerCase().includes(filter.toLowerCase()));
  list.forEach((s,i)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i+1}</td><td>${s.name}</td><td>${s.reg||''}</td><td>${s.cls||''}</td><td>${s.parent||''}</td>
      <td><button class="viewStu" data-id="${s.id}">View</button> <button class="delStu" data-id="${s.id}">Delete</button></td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll('.delStu').forEach(b=> b.onclick = ()=> { if(confirm('Delete student?')){ DB.students = DB.students.filter(x=>x.id!==b.dataset.id); save(DB); renderStudents(); refreshStats(); populateSelects(); }});
  tbody.querySelectorAll('.viewStu').forEach(b=> b.onclick = ()=> { const s = DB.students.find(x=>x.id===b.dataset.id); alert(JSON.stringify(s,null,2)); });
}
document.getElementById('searchStudents').addEventListener('input', e=> renderStudents(e.target.value));
document.getElementById('exportStudents').addEventListener('click', ()=>{
  const rows = [['Name','Reg','Class','Parent'], ...DB.students.map(s=>[s.name,s.reg||'',s.cls||'',s.parent||''])];
  const csv = rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], {type:'text/csv'}), url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download='students.csv'; a.click(); URL.revokeObjectURL(url);
});

// ---------- TEACHERS ----------
document.getElementById('teacherForm').addEventListener('submit', e=>{
  e.preventDefault();
  const name = document.getElementById('tName').value.trim();
  const staff = document.getElementById('tStaff').value.trim();
  const subs = document.getElementById('tSubjects').value.split(',').map(s=>s.trim()).filter(Boolean);
  DB.teachers.push({id: tid(), name, staff, subjects: subs});
  save(DB); document.getElementById('teacherForm').reset(); renderTeachers(); refreshStats(); populateSelects();
});
function renderTeachers(){
  const tbody = document.querySelector('#teachersTable tbody'); tbody.innerHTML='';
  DB.teachers.forEach((t,i)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i+1}</td><td>${t.name}</td><td>${t.staff||''}</td><td>${(t.subjects||[]).join(', ')}</td>
      <td><button class="delT" data-id="${t.id}">Delete</button></td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll('.delT').forEach(b=> b.onclick = ()=> { if(confirm('Delete teacher?')){ DB.teachers = DB.teachers.filter(x=>x.id!==b.dataset.id); save(DB); renderTeachers(); refreshStats(); populateSelects(); }});
}

// ---------- CLASSES ----------
document.getElementById('classForm').addEventListener('submit', e=>{
  e.preventDefault();
  const name = document.getElementById('cName').value.trim();
  const teacherStaff = document.getElementById('cTeacher').value.trim();
  DB.classes.push({id: cid(), name, teacherStaff});
  save(DB); document.getElementById('classForm').reset(); renderClasses(); refreshStats(); populateSelects();
});
function renderClasses(){
  const tbody = document.querySelector('#classesTable tbody'); tbody.innerHTML='';
  DB.classes.forEach((c,i)=>{
    const studentsIn = DB.students.filter(s=>s.cls===c.name).length;
    const teacher = DB.teachers.find(t=>t.staff===c.teacherStaff);
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i+1}</td><td>${c.name}</td><td>${teacher?teacher.name:''}</td><td>${studentsIn}</td><td><button class="delC" data-id="${c.id}">Delete</button></td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll('.delC').forEach(b=> b.onclick = ()=> { if(confirm('Delete class?')){ DB.classes = DB.classes.filter(x=>x.id!==b.dataset.id); save(DB); renderClasses(); refreshStats(); populateSelects(); }});
}

// ---------- ATTENDANCE ----------
function prepareAttendance(){
  const sel = document.getElementById('attClassSelect'); sel.innerHTML='';
  DB.classes.forEach(c=> sel.insertAdjacentHTML('beforeend', `<option value="${c.name}">${c.name}</option>`));
  document.getElementById('attDate').valueAsDate = new Date();
  document.getElementById('attendanceArea').innerHTML='';
}

document.getElementById('loadAttendance').addEventListener('click', ()=>{
  const cls = document.getElementById('attClassSelect').value;
  const date = document.getElementById('attDate').value;
  if(!cls || !date) return alert('Choose class and date');
  const key = `${date}|${cls}`;
  if(!DB.attendance[key]){
    DB.attendance[key] = {};
    DB.students.filter(s=>s.cls===cls).forEach(s=> DB.attendance[key][s.id] = true);
    save(DB);
  }
  renderAttendance(key, cls);
});

function renderAttendance(key, cls){
  const area = document.getElementById('attendanceArea'); area.innerHTML='';
  const list = DB.students.filter(s=>s.cls===cls);
  const table = document.createElement('table'); table.className='data-table';
  table.innerHTML = `<thead><tr><th>#</th><th>Name</th><th>Present</th></tr></thead>`;
  const tbody = document.createElement('tbody');
  list.forEach((s,i)=>{
    const present = DB.attendance[key] && DB.attendance[key][s.id];
    const tr = document.createElement('tr'); tr.innerHTML = `<td>${i+1}</td><td>${s.name}</td><td><input type="checkbox" data-stu="${s.id}" ${present? 'checked':''}></td>`;
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  const btn = document.createElement('button'); btn.className='btn'; btn.textContent='Save Attendance';
  btn.onclick = ()=>{
    tbody.querySelectorAll('input[type=checkbox]').forEach(cb=> DB.attendance[key][cb.dataset.stu] = !!cb.checked);
    save(DB); alert('Attendance saved');
  };
  area.appendChild(table); area.appendChild(btn);
}

// ---------- EXAMS & MARKS ----------
document.getElementById('examForm').addEventListener('submit', e=>{
  e.preventDefault();
  const name = document.getElementById('examName').value.trim();
  const cls = document.getElementById('examClass').value.trim();
  const subs = document.getElementById('examSubjects').value.split(',').map(s=>s.trim()).filter(Boolean);
  if(!name || !cls) return alert('Exam name and class required');
  const ex = {id: examId(), name, class: cls, subjects: subs, marks: {}};
  DB.exams.push(ex); save(DB); document.getElementById('examForm').reset(); renderExams();
});

function renderExams(){
  const container = document.getElementById('examsList'); container.innerHTML='';
  DB.exams.forEach(ex=>{
    const div = document.createElement('div'); div.className='panel';
    div.innerHTML = `<strong>${ex.name}</strong> — Class: ${ex.class} — Subjects: ${ex.subjects.join(', ')} <div style="margin-top:8px">
      <button class="enter" data-id="${ex.id}">Enter/View Marks</button> <button class="delExam" data-id="${ex.id}">Delete</button>
    </div>`;
    container.appendChild(div);
  });
  container.querySelectorAll('.enter').forEach(b=> b.onclick = ()=> enterMarks(b.dataset.id));
  container.querySelectorAll('.delExam').forEach(b=> b.onclick = ()=> { if(confirm('Delete exam?')){ DB.exams = DB.exams.filter(x=>x.id!==b.dataset.id); save(DB); renderExams(); }});
}

function enterMarks(examId){
  const ex = DB.exams.find(x=>x.id===examId);
  if(!ex) return;
  document.getElementById('marksExamTitle').innerText = `${ex.name} — ${ex.class}`;
  const area = document.getElementById('marksArea'); area.innerHTML = '';
  const header = document.createElement('div'); header.style.fontWeight='700';
  header.innerHTML = `<div style="display:flex;gap:8px"><div style="width:220px">Student</div>${ex.subjects.map(s=>`<div style="width:120px">${s}</div>`).join('')}</div>`;
  area.appendChild(header);

  const list = DB.students.filter(s=>s.cls===ex.class);
  list.forEach(s=>{
    const row = document.createElement('div'); row.style.display='flex'; row.style.gap='8px'; row.style.marginTop='6px'; row.style.alignItems='center';
    row.innerHTML = `<div style="width:220px">${s.name}</div>` + ex.subjects.map(sub=>{
      const val = (ex.marks[s.id] && ex.marks[s.id][sub]) || '';
      return `<input data-stu="${s.id}" data-sub="${sub}" type="number" min="0" max="100" style="width:120px" value="${val}">`;
    }).join('');
    area.appendChild(row);
  });

  document.getElementById('marksPanel').classList.remove('hidden');
  document.getElementById('saveMarks').onclick = ()=>{
    const inputs = area.querySelectorAll('input[data-stu]');
    inputs.forEach(inp=>{
      const sid = inp.dataset.stu; const sub = inp.dataset.sub; const val = parseFloat(inp.value);
      if(!ex.marks[sid]) ex.marks[sid] = {};
      if(!isNaN(val)) ex.marks[sid][sub] = val;
    });
    save(DB); alert('Marks saved'); renderExams();
  };
  showSection('exams');
  document.getElementById('marksPanel').scrollIntoView({behavior:'smooth'});
}

// ---------- REPORT CARD ----------
function populateSelects(){
  const stuSel = document.getElementById('reportStudent'); stuSel.innerHTML = '<option value="">Select student</option>';
  DB.students.forEach(s=> stuSel.insertAdjacentHTML('beforeend', `<option value="${s.id}">${s.name} (${s.reg||s.cls||''})</option>`));
  const examSel = document.getElementById('reportExam'); examSel.innerHTML = '<option value="">Select exam</option>';
  DB.exams.forEach(e=> examSel.insertAdjacentHTML('beforeend', `<option value="${e.id}">${e.name} — ${e.class}</option>`));
}

function prepareReport(){
  populateSelects();
  const sel = document.getElementById('reportStudent');
  if(CURRENT.role==='student'){ sel.value = CURRENT.studentId; sel.disabled = true; }
  else sel.disabled = false;
}

document.getElementById('generateReport').addEventListener('click', ()=>{
  const sid = document.getElementById('reportStudent').value;
  const eid = document.getElementById('reportExam').value;
  if(!sid || !eid) return alert('Choose student and exam');
  const student = DB.students.find(s=>s.id===sid);
  const exam = DB.exams.find(e=>e.id===eid);
  const marks = (exam.marks[sid]) || {};
  const subjects = exam.subjects;
  const rows = subjects.map(sub => ({subject: sub, score: (marks[sub] !== undefined ? marks[sub] : 'N/A')}));
  const numeric = rows.map(r=>typeof r.score==='number' ? r.score : null).filter(v=>v!==null);
  const total = numeric.reduce((a,b)=>a+b,0);
  const avg = numeric.length ? (total / numeric.length) : 0;
  let grade = 'N/A';
  if(numeric.length){
    if(avg>=80) grade='A';
    else if(avg>=70) grade='B';
    else if(avg>=60) grade='C';
    else if(avg>=50) grade='D';
    else grade='F';
  }

  const box = document.getElementById('reportBox'); box.classList.remove('hidden');
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div><h3>Report Card — ${exam.name}</h3><div>${new Date().toLocaleDateString()}</div></div>
      <div><strong>${student.name}</strong><br>${student.reg||''}<br>${student.cls||''}</div>
    </div>
    <table style="width:100%;margin-top:12px;border-collapse:collapse">
      <thead><tr style="background:#fbfdff"><th>Subject</th><th>Score</th></tr></thead>
      <tbody>
        ${rows.map(r=>`<tr><td style="padding:6px;border-bottom:1px solid #eee">${r.subject}</td><td style="padding:6px;border-bottom:1px solid #eee">${r.score}</td></tr>`).join('')}
      </tbody>
    </table>
    <div style="margin-top:10px"><strong>Total:</strong> ${total} &nbsp;&nbsp; <strong>Average:</strong> ${avg.toFixed(2)} &nbsp;&nbsp; <strong>Grade:</strong> ${grade}</div>
    <div style="margin-top:10px"><button id="printBtn" class="btn">Print / Save PDF</button></div>
  `;
  document.getElementById('printBtn').onclick = ()=> window.print();
});

// ---------- NOTICES ----------
document.getElementById('noticeForm').addEventListener('submit', e=>{
  e.preventDefault();
  const t = document.getElementById('noticeTitle').value.trim();
  const txt = document.getElementById('noticeText').value.trim();
  if(!t||!txt) return;
  DB.notices.push({id:iid(), title:t, text:txt, date: new Date().toISOString()});
  save(DB); document.getElementById('noticeForm').reset(); renderNotices(); renderNoticesAdmin();
});
function renderNoticesAdmin(){
  const ul = document.getElementById('noticeAdmin'); ul.innerHTML='';
  DB.notices.slice().reverse().forEach(n=> {
    const li = document.createElement('li'); li.className='panel';
    li.innerHTML = `<strong>${n.title}</strong> — ${n.text} <div class="muted">${new Date(n.date).toLocaleString()}</div>
      <div style="margin-top:6px"><button class="delN" data-id="${n.id}">Delete</button></div>`;
    ul.appendChild(li);
  });
  ul.querySelectorAll('.delN').forEach(b=> b.onclick = ()=> { if(confirm('Delete notice?')){ DB.notices = DB.notices.filter(x=>x.id!==b.dataset.id); save(DB); renderNotices(); renderNoticesAdmin(); }});
}

// ---------- EXPORT / IMPORT / RESET / LOGOUT ----------
document.getElementById('exportData').addEventListener('click', ()=>{
  const blob = new Blob([JSON.stringify(DB,null,2)], {type:'application/json'}); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'sms_backup.json'; a.click(); URL.revokeObjectURL(url);
});
document.getElementById('importDataBtn').addEventListener('click', ()=> document.getElementById('importFile').click());
document.getElementById('importFile').addEventListener('change', (ev)=>{
  const f = ev.target.files[0]; if(!f) return;
  const r = new FileReader(); r.onload = ()=> {
    try {
      const obj = JSON.parse(r.result);
      if(confirm('Replace current data with imported data?')){ DB = obj; save(DB); location.reload(); }
    } catch(e){ alert('Invalid JSON'); }
  }; r.readAsText(f);
});
document.getElementById('resetBtn').addEventListener('click', ()=> { if(confirm('Clear all local data?')){ localStorage.removeItem(KEY); location.reload(); }});
document.getElementById('logoutBtn').addEventListener('click', ()=> { CURRENT=null; loginView.classList.remove('hidden'); dashboardView.classList.add('hidden'); });

// ---------- HELPERS ----------
function populateSelects(){
  // for attendance/class lists/report selects
  const attSel = document.getElementById('attClassSelect'); attSel.innerHTML='';
  DB.classes.forEach(c=> attSel.insertAdjacentHTML('beforeend', `<option value="${c.name}">${c.name}</option>`));

  const reportStu = document.getElementById('reportStudent'); reportStu.innerHTML = '<option value="">Select student</option>';
  DB.students.forEach(s=> reportStu.insertAdjacentHTML('beforeend', `<option value="${s.id}">${s.name} (${s.reg||s.cls||''})</option>`));

  const reportEx = document.getElementById('reportExam'); reportEx.innerHTML = '<option value="">Select exam</option>';
  DB.exams.forEach(e=> reportEx.insertAdjacentHTML('beforeend', `<option value="${e.id}">${e.name} — ${e.class}</option>`));
}
// Demo Users (example from your system)
const users = [
  {username: 'admin', password: '12345', role: 'admin'},
  {username: 'teacher1', password: 'teach123', role: 'teacher'},
  {username: 'student1', password: 'std123', role: 'student'}
];

// Forgot Password Click
document.getElementById('forgotPassLink').addEventListener('click', (e) => {
  e.preventDefault();

  const username = prompt("Enter your username:");
  const role = prompt("Enter your role (admin/teacher/student):");

  if(username && role){
    const user = users.find(u => u.username === username && u.role === role);
    if(user){
      alert(`Your password is: ${user.password}`);
    } else {
      alert("User not found! Check your username and role.");
    }
  } else {
    alert("Please enter both username and role.");
  }
});
// ===== CALENDAR FUNCTIONALITY =====
let currentDate = new Date();

function renderCalendar(date) {
  const monthNames = ["January","February","March","April","May","June",
                      "July","August","September","October","November","December"];
  const monthYear = document.getElementById('monthYear');
  monthYear.textContent = `${monthNames[date.getMonth()]} ${date.getFullYear()}`;

  const calendarBody = document.getElementById('calendarBody');
  calendarBody.innerHTML = '';

  // Weekday headers
  const weekdays = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  weekdays.forEach(day => {
    const dayDiv = document.createElement('div');
    dayDiv.classList.add('header-day');
    dayDiv.textContent = day;
    calendarBody.appendChild(dayDiv);
  });

  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  const lastDate = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

  // Empty slots before first day
  for(let i=0; i<firstDay; i++){
    const emptyDiv = document.createElement('div');
    calendarBody.appendChild(emptyDiv);
  }

  // Days of the month
  for(let i=1; i<=lastDate; i++){
    const dayDiv = document.createElement('div');
    dayDiv.textContent = i;
    if(i === new Date().getDate() && date.getMonth() === new Date().getMonth() && date.getFullYear() === new Date().getFullYear()){
      dayDiv.classList.add('today');
    }
    calendarBody.appendChild(dayDiv);
  }
}

// Navigation buttons
document.getElementById('prevMonth').addEventListener('click', () => {
  currentDate.setMonth(currentDate.getMonth() - 1);
  renderCalendar(currentDate);
});
document.getElementById('nextMonth').addEventListener('click', () => {
  currentDate.setMonth(currentDate.getMonth() + 1);
  renderCalendar(currentDate);
});

// Initial render
renderCalendar(currentDate);
// Generate report card for 9 subjects
document.getElementById('reportForm').addEventListener('submit', function(e){
  e.preventDefault();
  
  const studentName = document.getElementById('studentName').value;
  const subjects = document.querySelectorAll('.subjectName');
  const marks = document.querySelectorAll('.subjectMark');
  
  let total = 0;
  let subjectsHTML = '';

  for(let i=0; i<subjects.length; i++){
    const subName = subjects[i].value;
    const mark = Number(marks[i].value);
    total += mark;
    subjectsHTML += `<p><strong>${subName}:</strong> ${mark}</p>`;
  }

  const avg = (total / subjects.length).toFixed(2);
  const grade = avg >= 90 ? 'A' : avg >= 75 ? 'B' : avg >= 50 ? 'C' : 'D';

  const reportBox = document.getElementById('reportCard');
  reportBox.classList.remove('hidden');
  reportBox.innerHTML = `
    <h3>Report Card: ${studentName}</h3>
    ${subjectsHTML}
    <p><strong>Total:</strong> ${total}</p>
    <p><strong>Average:</strong> ${avg}</p>
    <p><strong>Grade:</strong> ${grade}</p>
    <button onclick="window.print()">Print Report</button>
  `;
});


// initial renders
renderStudents(); renderTeachers(); renderClasses(); renderExams(); refreshStats(); renderNoticesAdmin(); populateSelects();

// If a user is already logged (rare), you could restore session — for demo we require login each load.
