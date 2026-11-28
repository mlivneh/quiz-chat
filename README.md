# quiz-chat — צ'אט כיתתי לחידון

הקבוצות כותבות תשובות מהטלפון, המורה רואה אותן לפי סדר ההגעה ומחלק נקודות ידנית.
השאלות עצמן נשארות במצגת.

- תלמידים: `https://<השרת>/`
- מורה: `https://<השרת>/teacher.html` (סיסמה = משתנה הסביבה `ADMIN_PASS`)

## הרצה מקומית
```
npm install
set ADMIN_PASS=סיסמה      (Windows)
npm start
```
ואז http://localhost:3000

## Render
Web Service, Free · Build: `npm install` · Start: `npm start` · Environment: `ADMIN_PASS`.
השרת נרדם אחרי 15 דקות בלי תנועה: לפתוח את דף המורה כמה דקות לפני השיעור.
הניקוד וגיבוי התשובות נשמרים בדפדפן של המורה, כך שהפעלה מחדש של השרת לא מוחקת אותם.
