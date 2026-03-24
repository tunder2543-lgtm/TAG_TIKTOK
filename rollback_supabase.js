const fs = require('fs');
const file = 'c:/Users/B1/Downloads/LL/index.html';
let content = fs.readFileSync(file, 'utf8');

// Remove Supabase import
content = content.replace(/<!-- โหลด Supabase JS -->\s*<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2"><\/script>/g, '');

// Remove Nav Buttons
content = content.replace(/<div class="flex gap-2">\s*<button id="navCreateBtn"[\s\S]*?<\/button>\s*<button id="navHistoryBtn"[\s\S]*?<\/button>\s*<\/div>/g, '');

// Remove Save Cloud Button
content = content.replace(/<button id="saveCloudBtn"[\s\S]*?<\/button>\s*/g, '');

// Remove History View HTML completely
content = content.replace(/<!-- MAIN APP: HISTORY VIEW -->[\s\S]*?<\/div>\s*<\/div>/, '');

// Remove Save Cloud Modal completely
content = content.replace(/<!-- Save Cloud Modal -->[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/, '');

// Remove Supabase Init JS & Global Errror Handler
content = content.replace(/\/\/ ระบบแจ้งเตือน Error ทันทีเพื่อหาสาเหตุ[\s\S]*?\/\/ ตัวแปรเก็บข้อมูล/, '// ตัวแปรเก็บข้อมูล');

// Remove JS element declarations for SPA and Cloud
content = content.replace(/const createView = document.*?;\s*const historyView = document.*?;/g, '');
content = content.replace(/const navCreateBtn = document.*?;\s*const navHistoryBtn = document.*?;/g, '');
content = content.replace(/const saveCloudBtn = document.*?;\s*/g, '');

// Remove SPA logic
const spaLogicPattern = /\/\/ ------------- การจัดการมุมมอง \(SPA\) -------------[\s\S]*?\/\/ ------------- Supabase Save Logic -------------/;
content = content.replace(spaLogicPattern, '');

// Remove Save Cloud Logic
const saveLogicPattern = /\/\/ ------------- Supabase Save Logic -------------[\s\S]*?\/\/ ------------- History Loading Logic -------------/;
content = content.replace(saveLogicPattern, '');

// Remove History Loading Logic
const historyLogicPattern = /\/\/ ------------- History Loading Logic -------------[\s\S]*?\/\/ จัดการ Modal การแมประหัส/;
content = content.replace(historyLogicPattern, '// จัดการ Modal การแมประหัส');

fs.writeFileSync(file, content, 'utf8');
console.log("Supabase reverted.");
