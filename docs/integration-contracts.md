# OFF COURSE — Shared Game & API Integration Contracts

גרסה 4.1.0 (מוצעת) | 28 בדצמבר 2026 | שילוב החלטות שלב 1 בגרסה 4.0.0

סטטוס: טיוטת שילוב על בסיס גרסה 4.0.0 שב־dev (PR #93). לפי אישור מפתחת שלב 1, הצוות אישר סף 300 נקודות ומדד chaseDirection. נוסח הגרסה המשולבת ממתין ל־Code Review ולאישור הצוות. תנאי ההצלחה של שלבים 3 ו־5 נשמרים מגרסה 4.0.0.

## 1. מטרת המסמך ומעמדו

מסמך זה הוא חוזה הממשקים המשותפים של גרסת הבסיס (MVP): הוא מאפשר לפתח את חמשת שלבי המשחק, ממשק המשתמש והשרת במקביל, תוך שמירה על תאימות. הוא מאגד את ההחלטות שאושרו ב־13 סבבי התכנון, ללא קיבוע פרטי משחקיות שלא נקבעו. שמות פונקציות ושדות שהוסכמו הם החוזה המיועד; דוגמאות הקוד אינן קוד מאומת מהמאגר ואינן מימוש מלא.

מקורות: Off Course Game Design v4.0 (סעיפים 5–9, 11–12); Off Course Technical Specification v4.0 (סעיפים 2–16); Off Course GitHub Workflow Guide; Off-Course-GitHub-Task-Center-HE (45 משימות); החלטות A02 בשיחה. האפיון קובע משחקיות ועלילה, המפרט קובע ארכיטקטורה וטכנולוגיות, מסמך זה קובע חוזים מדויקים, מרכז המשימות קובע תכולה ותלויות, נוהל GitHub קובע תהליך עבודה והקוד קובע את מצב המימוש בפועל. אין להכריע עצמאית בסתירה; יש לתעד, לתאם ולאשר שינוי. A01–E09 הם מזהי משימה פנימיים, לא מספרי GitHub ולא שיוך קשיח למפתחת. חלוקת עבודה לפי משימות בפועל.

תחום: משחק יחיד בדפדפן מחשב, 2.5D, חמישה שלבים ליניאריים; JavaScript, React, Phaser, Tiled, Vite, React Router, Node.js, Express, MongoDB/Mongoose, JWT, bcrypt ו־AWS. אין שינוי Stack, תמיכה במובייל, Replay של שלבים קודמים, מערכת חיים/מטבעות/ציוד גלובלית, מערכת Anti-Cheat מלאה או הרחבות עלילה שלא אושרו. Assets בהתאם לרישוי ולמוסכמות E01.

### גרסאות סביבת הפיתוח

| רכיב          | גרסה    |
| ------------- | ------- |
| Node.js (LTS) | 24.22.3 |
| npm           | 11.19.1 |

כל חברות הצוות נדרשות לעבוד עם הגרסאות המוסכמות.

הגרסאות מוגדרות בקובצי `package.json` של הלקוח והשרת ובקובץ `.nvmrc` עבור Node.js.

הגדרת `engine-strict=true` מחייבת התאמה לדרישות הגרסה בעת התקנת התלויות.

עדכון גרסאות מחייב תיאום ואישור הצוות, בדיקות תקינות ו-Code Review.

## 2. ארכיטקטורה וחלוקת אחריות (שלב 1)

| שכבה    | אחריות                                                                                   | גבול אחריות                                |
| ------- | ---------------------------------------------------------------------------------------- | ------------------------------------------ |
| React   | מסכים, ניווט, פרופיל, Context/Hooks, HUD, הוראות ותפריטים, תוצאות, שירותי HTTP           | אינו מחשב חוקי משחק ואינו שומר ישירות במסד |
| Phaser  | סצנות, מפות, מצלמה, קלט, תנועה, פיזיקה, אויבים, אנימציות, מכניקות, מדדים ותוצאה בזמן אמת | אינו פונה לשרת או למסד הנתונים             |
| Express | הזדהות והרשאות, ולידציה, ניהול התקדמות, שמירה וטיפול בשגיאות                             | אינו מריץ את המשחק בזמן אמת                |
| MongoDB | חשבון, הדרכה, התקדמות, תוצאות מוצלחות ומצב ספינה שמור                                    | אינו שומר מצב ניסיון חלקי                  |

React → Commands → Phaser; Phaser → Event Bus → React; React Services → REST/JSON → Express → Mongoose → MongoDB. התשובה חוזרת ל־React, ולא ישירות לסצנה. השרת הוא מקור האמת להתקדמות; Phaser הוא מקור האמת למכניקות ולמדדים במהלך ניסיון. React רשאי לעצב ולהמיר יחידות לתצוגה אך לא לחשב נזק, ניצחון או כשירות. מסך הצלחה סופי מוצג רק לאחר אישור שמירה מהשרת. כישלון או יציאה אינם שומרים ניסיון חלקי.

## 3. מעטפת המשחק (שלב 2)

רכיב React משותף אחד לכל השלבים (שם מוצע GameScreen) יכיל את GameHost, ה־HUD התחתון ורכיבי הוראות ותפריטים משותפים. GameHost מנהל מופע Phaser יחיד; BootScene ו־PreloadScene משמשות תשתית טעינה לפי המפרט, ואינן שלבי משחק. כל אחד מחמשת השלבים הוא סצנת Phaser עצמאית, לא מסך React נפרד. מיפוי מרכזי בוחר סצנה לפי levelId. אין להריץ יותר ממופע מנוע אחד; יצירה בכניסה למסך, השמדה ביציאה, וניסיון חוזר באמצעות ניקוי והפעלה מחדש של הסצנה באותו מופע.

| רכיב / מסך                                                     | אחריות / משימה                                   |
| -------------------------------------------------------------- | ------------------------------------------------ |
| Welcome, App Layout, routes                                    | E02: פתיחה, ניווט, שלד ונתיבים                   |
| Register, Login, Auth                                          | D04: טפסים, ולידציה, מצב הזדהות                  |
| Tutorial, Info, Status                                         | E03: הסבר ראשון, מידע חוזר, דמות, שלבים וסטטוס   |
| GameScreen                                                     | E02/E06: שילוב רכיבים, נתוני פתיחה, ניווט ושמירה |
| GameHost                                                       | A03: אירוח Phaser, טעינה ומחזור חיים, Sandbox    |
| HUD                                                            | B03: מדדים, יעד וכפתורי שליטה                    |
| PauseMenu, SettingsMenu, ExitConfirmation                      | B04: השהיה, הגדרות MVP ואישור יציאה              |
| LevelInstructions, SuccessScreen, FailureScreen, VictoryScreen | E04: הוראות ותוצאות משותפות                      |
| סצנות                                                          | A05–A07, B05–B07, C05–C07, D05–D07, E05/E07      |

ההדרכה הראשונית הכללית על המשחק והעלילה מוצגת לאחר הזדהות, כאשר `UserProfile.tutorialCompleted=false`, ולפני תחילת שלב 1.

לא ניתן לסגור את ההדרכה באמצעות X או לדלג עליה (אין פעולת Skip בגרסת ה-MVP). המשתמשת יכולה להתקדם בין מסכי ההדרכה, והשלמתה נרשמת רק לאחר הגעה למסך האחרון ובחירה בכפתור ״המשך״.

לאחר השלמת ההדרכה היא לא תוצג אוטומטית בכניסות הבאות, אך ניתן יהיה לפתוח אותה מחדש באמצעות כפתור המידע (Info). פתיחה מחדש אינה משנה את `tutorialCompleted`.

הוראות קצרות וספציפיות לכל שלב מוצגות בנפרד לפני כל ניסיון, ואינן תלויות בהשלמת ההדרכה הראשונית.

Status מציג דמות/אווטאר קבוע, מסלול, שלבים שהושלמו/פתוחים/נעולים, מידע, הגדרות והתנתקות. מסכי ההצלחה והכישלון יכולים להיות מוצגים מעל המשחק או במסך תוצאה נפרד לפי ה־Layout המוסכם, בלי לייצר מימוש לכל שלב. שמות רכיבים ומיקום קבצים להמחשה בלבד, עד בדיקת המאגר.

רכיבי E04 אחראים לתצוגת הוראות ותוצאות ולבקשת פעולות באמצעות callbacks בלבד; E06 אחראית לחיבור למחזור החיים, להזדהות, ל־API, לאימות ההתקדמות ולניווט. מוכנות להתחלה נגזרת מהניסיון הפעיל ומ־READY; אין התחלה אוטומטית. ממשקי ה־Props המתועדים ב־docs/mission-result-screens.md במסגרת PR #72 הם בסיס לתיאום E04/E06, בכפוף ל־Review ולמיזוג.

## 4. חוזה הפעלת שלב (שלב 3)

| levelId (Number שלם) | Scene           | שם המשימה                    |
| -------------------- | --------------- | ---------------------------- |
| 1                    | TownScene       | The Burning Trail — המרדף    |
| 2                    | ShipRepairScene | Ready to Sail — הכנת הספינה  |
| 3                    | SeaScene        | Into the Unknown — ההפלגה    |
| 4                    | FortressScene   | Behind Enemy Lines — המבצר   |
| 5                    | CaveScene       | More Than Gold — האוצר הנסתר |

מבנה LevelStartData: שני שדות חובה, levelId ו־initialData (Object שאינו null או מערך). בשלבים 1, 2, 4, 5 הוא אובייקט ריק ב־MVP. שלב 3 חייב לקבל shipState מההתקדמות שאושרה בשרת.

```javascript
{ levelId: 1, initialData: {} }
{ levelId: 3, initialData: { shipState: { shipIntegrity: 85 } } }
```

שומרים עותק מקורי בלתי משתנה של initialData לכל כניסה; כל ניסיון מאתחל עותק עבודה חדש. Level Configuration (מהירויות, מפות, ספים וכו') נפרד מנתוני הפתיחה; Game State משתנה בתוך Phaser בלבד. GameHost אינו מוסמך לפתוח שלב: E06 בודק את ההתקדמות ומעביר רק את השלב הנוכחי אם gameCompleted=false. שרת אוכף זאת גם בשמירה. מזהה לא תקין, שלב נעול, מצב ספינה חסר או ערך שגוי מונעים טעינה. בכשל קריאת התקדמות: הצגת שגיאה וניסיון טעינה חוזר; אין המצאת ערך או מעבר ל־100%. Mock מותר רק בסביבת פיתוח/בדיקות מופרדת.

## 5. מחזור החיים ו־Game Controller (שלבים 4, 11)

מצבי המשחק המוסכמים: LOADING (הכנת משאבים), READY (מוכן, ממתין לאישור), RUNNING (פעיל), PAUSED (מושהה), COMPLETED (הצלחה במשחק, לא בהכרח שמורה), FAILED (כישלון), DESTROYED (משאבים שוחררו). לפני יצירת מופע ניתן להתייחס למצב כ־DESTROYED ללא מזהה ניסיון פעיל.

| פעולה                     | מצב מותר / תוצאה                                                   |
| ------------------------- | ------------------------------------------------------------------ |
| loadLevel(levelStartData) | ללא מופע / DESTROYED → LOADING → READY                             |
| startLevel()              | READY → RUNNING                                                    |
| pauseLevel()              | RUNNING → PAUSED                                                   |
| resumeLevel()             | PAUSED → RUNNING                                                   |
| restartLevel()            | RUNNING / PAUSED / FAILED → LOADING → READY; ניסיון חדש באותו מנוע |
| destroyLevel()            | כל מצב פעיל → DESTROYED לאחר ניקוי                                 |
| getState()                | קריאה בלבד; עותק של state, levelId, attemptId                      |
| זיהוי הצלחה / כישלון      | RUNNING → COMPLETED / FAILED, תוצאה אחת בלבד                       |
| כשל טעינה                 | LOADING → LEVEL_LOAD_FAILED → ניקוי → DESTROYED                    |

כל שש פעולות השינוי מחזירות Promise<CommandResult>. הממשק אסינכרוני גם כשהפעולה עצמה מיידית. פעולה לא מותרת/כפולה נדחית ללא שינוי מצב; פעולות מתחרות מסודרות כך שלא ייווצר מופע נוסף. getState הוא ממשק קריאה בלבד, ללא הפניות לאובייקטים פנימיים. צורת ערכי החזרה שאושרה:

```javascript
{ ok: true, state: "PAUSED", levelId: 2, attemptId: "attempt-002" }
{ ok: false, code: "INVALID_STATE", state: "LOADING" }
```

מזהה ניסיון חדש נוצר בתשתית לפני טעינת הסצנה, ייחודי בין ניסיונות וידוע לשכבת React לפני אירועים ראשונים; אופן יצירתו אינו מחייב פורמט מסוים. פעולות לא חוקיות או מתחרות לא יגרמו למעברי מצב כפולים. במקרה כשל טעינה נשלח LEVEL_LOAD_FAILED, מבוצע ניקוי, ו־LEVEL_DESTROYED נשלח רק כשניקוי המופע הושלם; אם הניקוי נכשל, לא מייצרים מופע חדש עד טיפול בטוח. פרטי קודי כשל טכניים נוספים והחזרה בכשל ניקוי דורשים תיאום A03/E06 (ראו סעיף 15).

טעינה אינה התחלה: גם אם הסצנה וה־HUD מוכנים, לא מפעילים תנועה, תקלות, אויבים, שעונים או מכניקות עד startLevel. סדר: רישום מאזינים → הקצאת attemptId → טעינה → מדדים ומטרה ראשוניים → LEVEL_READY → אישור השחקנית → RUNNING ו־LEVEL_STARTED. Retry חוזר ל־READY עם הוראות לפני התחלה. אין restart לאחר COMPLETED; יש לטפל בשמירה או ביציאה. מעבר לשלב הבא לאחר שמירה יתבצע דרך טעינת מעטפת השלב הבא וניקוי הקודם, בלי שני מנועים פעילים.

Pause: עצירת תנועת שחקנית/ספינה, אויבים, אנימציות, פיזיקה, קליעים, שעונים, הצפה, תקלות, זיהוי ואתגרי תזמון. React ותפריטי השהיה/המשך נשארים פעילים. Resume מחזיר לאותו מצב וזמן. קלט משחק לא מתקבל כשהשלב לא RUNNING. Restart מבטל משאבים של הניסיון הישן, מאפס HUD ומצב משחק, ומפעיל מחדש את הסצנה מאותם נתוני פתיחה. Exit בזמן משחק דורש אישור ואזהרה שאין שמירה חלקית; לאחר אישור משמיד את המופע וחוזר לסטטוס. תפריטים לא מפעילים לוגיקה בזמן אמת. כל מערכת משחררת משאבים שהיא יצרה (מאזינים, שעונים, callbacks, colliders, אנימציות ואובייקטים זמניים); A03 מנהל את סדר הניקוי. אין להסיר מאזינים של רכיבים אחרים.

### 5.1 מימוש תשתית המשחק המשותפת

תשתית המשחק המשותפת מרכזת את ניהול מופע Phaser, מחזור החיים של השלבים, תקשורת האירועים וניקוי המשאבים. כל שלבי המשחק משתמשים בתשתית זו, ואין ליצור Controller, Event Bus או מנגנוני Lifecycle נפרדים לכל סצנה.

#### GameHost – מעטפת React

- רכיב React יחיד האחראי על אירוח המשחק.
- יוצר ומנהל GameController יחיד.
- אחראי לאתחול המנוע ולניקויו בעת יציאה.
- מעביר ל־React הודעה כאשר ה־Controller מוכן.
- מונע יצירה כפולה של Controller ומופע Phaser.
- אינו מכיל חוקי משחק או לוגיקה של שלבים.

#### GameController – מנהל המשחק

- הבעלים של מופע Phaser ושל מחזור החיים שלו.
- אחראי לטעינת שלבים, התחלה, השהיה, חידוש, ניסיון חוזר והשמדה.
- מרכז את המעברים בין מצבי המשחק המוגדרים בסעיף 5.
- מוודא טעינה לפני התחלה וקבלת LEVEL_READY לפני startLevel.
- מנהל ניסיונות באמצעות levelId ו-attemptId.
- מסדר פעולות מתחרות ומונע יצירת מופעי מנוע כפולים.
- אחראי לתיאום הניקוי לפני מעבר לניסיון או שלב אחר.

הממשק הציבורי כולל:

- ensureGame()
- loadLevel()
- startLevel()
- pauseLevel()
- resumeLevel()
- restartLevel()
- destroyLevel()
- getState()

#### BaseScene – מחלקת בסיס לסצנות

- מחלקת בסיס משותפת לסצנות המשחק.
- סצנות שלבים חדשות יירשו ממנה במקום לממש מחדש תשתיות משותפות.
- מרכזת התנהגות משותפת של אתחול, מחזור חיים וניקוי משאבים.
- מסייעת להבטיח רישום והסרה תקינים של מאזינים, שעונים ומשאבים.
- לוגיקת המשחק הייחודית לכל שלב נשארת בסצנה המתאימה.

#### Event Bus – תקשורת בין Phaser ל-React

- קיים מופע Event Bus משותף אחד לכל המשחק.
- סצנות אינן יוצרות Event Bus עצמאי.
- שמות האירועים מוגדרים בקובץ GAME_EVENTS מרכזי.
- תקשורת מ-React ל-Phaser מתבצעת דרך GameController.
- תקשורת מ-Phaser ל-React מתבצעת באמצעות Event Bus.
- יש לסנן אירועים לפי levelId ו-attemptId.
- ניקוי מאזינים נעשה באופן ממוקד; אין להשתמש ב-removeAllListeners מתוך סצנה.
- שמות האירועים ומבנה ההודעות כפופים לחוזה המוגדר בסעיף 6.

#### SandboxScene – סצנת בדיקה משותפת

- סצנה זמנית לבדיקת תשתיות ומערכות משחק משותפות.
- מאפשרת למפתחות לבדוק יכולות בלי להמתין למימוש שלב מלא.
- אינה אחת מחמש סצנות המשחק ואינה חלק מזרימת המשחק ב-Production.
- יש לשמור על הפרדה בינה לבין מימושי השלבים האמיתיים.

#### כללי שימוש מחייבים

1. אין ליצור GameController נוסף לכל שלב.
2. אין ליצור מופע Phaser נוסף בעת Restart.
3. אין לממש Event Bus נפרד בתוך סצנה.
4. יש להשתמש ב-BaseScene כבסיס לסצנות המשחק.
5. כל רכיב אחראי לשחרר את המשאבים שהוא יצר.
6. אין לשנות ממשקים משותפים ללא תיאום, עדכון החוזה ובדיקת הצרכנים.

## 6. Event Bus (שלב 5)

התקשורת מ־React למנוע היא באמצעות פעולות ה־Controller, ומהמנוע ל־React באמצעות Event Bus משותף אחד המבוסס Phaser.Events.EventEmitter, ללא ספרייה נוספת. אין Event Bus פר סצנה. קבועי שמות האירועים בקובץ מרכזי (שם מוצע gameEvents.js), ומופע משותף נפרד מהסצנות (שם מוצע eventBus.js). כל אירוע כולל מעטפת אחידה, עם data כאובייקט גם אם ריק; אין אובייקטי Phaser או callbacks במעטפת.

```javascript
import Phaser from "phaser";
export const eventBus = new Phaser.Events.EventEmitter();
// Example envelope
{ levelId: 2, attemptId: "attempt-002", data: {} }
```

| אירוע (קבוע מדויק)    | data — שדות וסוגים                                                | מועד / מקבל                                |
| --------------------- | ----------------------------------------------------------------- | ------------------------------------------ |
| LEVEL_READY           | status: "READY"                                                   | אחרי טעינה ואתחול, React מציג אפשרות התחלה |
| LEVEL_LOAD_FAILED     | code: String, message: String                                     | כשל טעינה, React מציג שגיאה טכנית          |
| LEVEL_DESTROYED       | {}                                                                | לאחר ניקוי מופע, שכבת אינטגרציה            |
| LEVEL_STARTED         | status: "RUNNING"                                                 | התחלת פעילות, React/HUD                    |
| METRIC_CHANGED        | metricId: String, value: Number/String/Boolean לפי ההגדרה         | שינוי מדד, HUD                             |
| OBJECTIVE_CHANGED     | text: String                                                      | שינוי יעד, HUD                             |
| INTERACTION_AVAILABLE | interactionId: String, available: Boolean, prompt: String או null | זמינות/הסרה; B02 ותצוגה                    |
| FAULT_CREATED         | faultId: String, faultType: String, message: String               | תקלה חדשה, HUD                             |
| FAULT_RESOLVED        | faultId: String                                                   | פתרון תקלה, HUD                            |
| SHIP_READY            | ready: Boolean                                                    | שינוי כשירות, HUD shipReady                |
| TIMER_UPDATED         | timerId: String, remainingMs: Number                              | עדכון שעון מוצג, HUD                       |
| LEVEL_COMPLETED       | result: LevelResult                                               | הצלחה חד־פעמית, React מתחיל שמירה          |
| LEVEL_FAILED          | reason: String (קוד מוסכם)                                        | כישלון חד־פעמי, React מציג תוצאה           |
| GAME_PAUSED           | {}                                                                | לאחר שההשהיה בוצעה בפועל                   |
| GAME_RESUMED          | {}                                                                | לאחר שהחידוש בוצע בפועל                    |

15 אירועים: 12 מהמפרט (§7) ועוד LEVEL_READY, LEVEL_LOAD_FAILED, LEVEL_DESTROYED שאושרו ב־A02. השולח הוא Phaser/תשתית המשחק; המקבל הוא שכבת האינטגרציה של React, המנתבת לתצוגה המתאימה. SHIP_READY מעדכן shipReady ישירות; זהו החריג המפורש שאושר בשלב 11 לכלל METRIC_CHANGED, ללא דיווח כפול. ready=false מעדכן מוכנות שאבדה. isReadyToSail הוא משתנה פנימי, ולא שם השדה ב־HUD. INTERACTION_AVAILABLE עם available=false ו־prompt=null מסיר הודעה עבור אותו מזהה. תקלה מוסרת לפי faultId בלבד. faultType לדוגמה HOLE; רשימת סוגים נוספת לפי B05. מטרות, הודעות וקודי כשל אינם תחליף לחוקי משחק.

```javascript
eventBus.emit(GAME_EVENTS.METRIC_CHANGED, {
  levelId: 1,
  attemptId: currentAttemptId,
  data: { metricId: "stones", value: 6 },
});
// Other data examples (same envelope):
// OBJECTIVE_CHANGED: { text: "Secure the cargo" }
// INTERACTION_AVAILABLE: { interactionId: "water-pump",
//   available: true, prompt: "Press E to use the pump" }
// FAULT_CREATED: { faultId: "hole-001", faultType: "HOLE",
//   message: "A new hole has appeared" }
// FAULT_RESOLVED: { faultId: "hole-001" }
// SHIP_READY: { ready: false }
// TIMER_UPDATED: { timerId: "levelTimer", remainingMs: 45000 }
```

```javascript
useEffect(() => {
  const handler = (event) => {
    if (event.levelId !== levelId || event.attemptId !== attemptId) return;
    const { metricId, value } = event.data;
    // Validate metricId and value against the active configuration.
    setMetrics((previous) => ({ ...previous, [metricId]: value }));
  };
  eventBus.on(GAME_EVENTS.METRIC_CHANGED, handler);
  return () => eventBus.off(GAME_EVENTS.METRIC_CHANGED, handler);
}, [levelId, attemptId]);
```

דוגמת האזנה זו להמחשה בלבד: חובה לממש ולידציה ואיפוס בפועל ולוודא שההרשמה והמזהה הפעיל מוכנים לפני טעינה, ולא להסתמך על תזמון useEffect בלבד. מאזינים לכל אירוע יוסרו באופן ממוקד בעת החלפת ניסיון/Unmount. יש להתעלם מאירועי ניסיון ישן, גם אם levelId זהה; אירוע DESTROYED של המופע היוצא צריך להיקלט בשכבת הניקוי לפני ביטול ההאזנה אליו. אין להשתמש ב־removeAllListeners מתוך סצנה. Event Bus אינו שומר היסטוריה או ערך אחרון ואינו פונה לשרת. נתוני פתיחה/ערכי מדדים יפורסמו בכל ניסיון; עדכונים אינם בכל פריים.

## 7. HUD, הוראות ומדדים (שלב 6)

HUD תחתון אחד (B03), עם יעד משימה, מדדים/התראות וכפתורי Info, Pause, Settings, Exit. Configuration-Driven: כל שלב מגדיר מדדים; מיפוי מרכזי מפנה להגדרות לפי levelId, במקום HUD נפרד לכל שלב. לא משנים רכיב משותף להוספת מדד מסוג קיים. מבנה פונקציונלי בלבד, העיצוב מתואם עם E01/E02. הוראות מידע אינן מכניקת משחק; יש לתאם B02/B03/B04/E04 כך שההודעה תוצג פעם אחת בלבד והמשחק לא ימשיך מאחורי תפריט שהוגדר כהשהיה.

| שדה הגדרת מדד | טיפוס / חובה                                               |
| ------------- | ---------------------------------------------------------- |
| metricId      | String ייחודי בשלב; חובה                                   |
| label         | String לתצוגה; חובה                                        |
| type          | counter / progress / text / status / timer / compass; חובה |
| min, max      | Number סופי; נדרש עבור progress, max>min                   |
| unit          | String אופציונלי                                           |
| icon          | String אופציונלי, מזהה אייקון מוסכם                        |
| order         | Number אופציונלי, סדר תצוגה                                |

| type     | ערך                      | כללי תצוגה                                     |
| -------- | ------------------------ | ---------------------------------------------- |
| counter  | Number סופי              | מונה, למשל 6; מלאי וניקוד שלמים לא שליליים     |
| progress | Number סופי בטווח שהוגדר | פס התקדמות; React מחשב יחס לתצוגה בלבד         |
| text     | String                   | מצב מילולי, למשל Reloading                     |
| status   | Boolean                  | מצב כן/לא עם תווית או חיווי נגיש               |
| timer    | Number לא שלילי          | מילישניות; TIMER_UPDATED.timerId תואם metricId |
| compass  | Number סופי, 0≤value<360 | 0 צפון, 90 מזרח, כיוון השעון                   |

```javascript
{ metricId: "shipIntegrity", label: "Ship Integrity",
  type: "progress", min: 0, max: 100, unit: "%" }
// METRIC_CHANGED.data: { metricId: "shipIntegrity", value: 85 }
```

| שלב | מזהי מדדים מוסכמים וסוגים                                                                                                                           |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | stones: counter; score: counter; chaseDirection: compass (0≤value<360; 0° צפון, 90° מזרח, בכיוון השעון)                                                                        |
| 2   | shipIntegrity: progress 0–100%; waterLevel: progress 0–100%; shipReady: status; planks: counter; hasHammer: status; repairProgress: progress 0–100% |
| 3   | shipIntegrity: progress 0–100%; compassHeading: compass; cannonStatus: text; חיווי התקדמות ליעד לפי C05, אם נדרש                                    |
| 4   | detectionStatus: text; mapCollected: status                                                                                                         |
| 5   | Level-specific tools: clue pouch with collected and placed items, and a compass toggled with C.                                                     |

מדדים אלה הם בסיס מוסכם; ערכי סף, טווחי מרחק, תוויות, מצבי תותח/זיהוי ומספר חידות נקבעים במשימות השלבים. לדוגמה Hidden/Exposed, Ready/Reloading הם דוגמאות טקסט בלבד, לא מנגנון זיהוי חדש. אין להוסיף מד זיהוי הדרגתי שלא אושר. הגדרות HUD ומדדי זמן אמת נשמרים בנפרד. אותו מזהה וסוג לאותה משמעות בשלבים שונים. Phaser מחשב ערכים; React מציג וממיר מילישניות לדקות ושניות. אין לחייב שעון בכל שלב. התראות FAULT_CREATED/RESOLVED לפי מזהה, ומידע אינטראקציה לפי interactionId, בנפרד ממדדים רגילים.

כל ניסיון: נקה ערכים/מטרה/התראות קודמות, טען הגדרות, קבל ערכי פתיחה. ערך שטרם התקבל יוצג כחסר, לא כ־0 מומצא; מדד לא מוכר או ערך מטיפוס/טווח שגוי יידחה תוך שמירת הערך התקין האחרון ואזהרה בפיתוח. עדכוני מדדים רציפים עד כ־10 לשנייה כברירת מחדל מומלצת, שעון רגיל ברזולוציית שנייה; שינוי קריטי ותוצאה סופית לא מעוכבים. Pause שומר את הערכים; Exit מנקה אותם ואת המאזינים. אין לשלוח מיקום או אנימציה ל־React בכל פריים.

## 8. תוצאות משחק ושמירה (שלב 7)

| שלב | תנאי הצלחה                           | כישלון / reason                      |
| --- | ------------------------------------ | ------------------------------------ |
| 1   | לפחות 300 נקודות ואיסוף חלק המפה שנפל            | PIRATES_ESCAPED — בריחה מעבר לסף     |
| 2   | הכנות/תיקונים/מטען נדרש והרמת עוגן   | SHIP_FLOODED או SHIP_CRITICAL_DAMAGE |
| 3   | הטבעת 2 ספינות אויב, איסוף 3 מפתחות, עגינה והטלת עוגן | SHIP_DESTROYED                       |
| 4   | איסוף חלק מפה                        | PLAYER_DETECTED לפי כלל הזיהוי       |
| 5   | כל החידות הנדרשות ופתיחת תיבת אוצר   | קודים ותנאים ייקבעו ב־E05/E07        |

UNKNOWN הוא קוד/תצוגת ברירת מחדל לסיבה שאינה מוכרת; כשל טעינה או שמירה אינו LEVEL_FAILED. ערכי סף ותנאי כישלון נוספים לפי האפיון והמשימות, לא החלטה חדשה כאן. קודי כישלון מוגדרים מרכזית; React ממפה אותם להודעות, למשל “Your ship was destroyed!” ו־“Level failed. Please try again.”

LEVEL_COMPLETED כולל data.result מסוג LevelResult: metrics (Object חובה, גם אם ריק ברמת האירוע), ומצב shipState חובה בשלב 2 בלבד. זהו עותק סופי, לא הפניה למצב הסצנה. שמות מדדים תואמים HUD. ברמת API כל מדד שהוגדר לשמירה הוא חובה (סעיף 11); React מחלץ רק שדות מותרים. אין דיווח הצלחה וכישלון גם יחד או יותר מתוצאה אחת לניסיון.

```javascript
// Full event example, stage 2
{ levelId: 2, attemptId: "attempt-002", data: { result: {
  metrics: { shipIntegrity: 85, waterLevel: 10, shipReady: true },
  shipState: { shipIntegrity: 85 }
} } }
// Stage 1 result: { metrics: { score: 300, stones: 3 } }
// Stage 3 result: { metrics: { shipIntegrity: 45 } }
// Stage 4 result: { metrics: { mapCollected: true } }
// Stage 5 result: { metrics: { objectiveCompleted: true } }
// Failure event example
{ levelId: 3, attemptId: "attempt-003", data: {
  reason: "SHIP_DESTROYED"
} }
```

React מנהל מצבי שמירה נפרדים: IDLE (טרם נדרשה), SAVING (בקשה פעילה), SAVED (התקבל אישור), SAVE_FAILED (כשל או תוצאה לא ודאית). בהצלחה Phaser עוצר פעילות, מסמן COMPLETED ושולח אירוע אחד. React שומר את התוצאה בזיכרון, שולח בקשה אחת פעילה, ומציג מצב שמירה. הצלחה סופית/פתיחת הבא רק אחרי אישור השרת. בכישלון Phaser עוצר ומסמן FAILED; React מציג Retry או Return to Menu ללא בקשת השלמה. Retry מאתחל את הניסיון המקורי. אין שמירה חלקית.

מניעת כפילות בשלוש שכבות: Phaser חוסם תוצאה שנייה; React מסנן attemptId וחוסם בקשות מקבילות; השרת מאמת משתמשת ושלב ומעדכן באופן מותנה ואטומי. בכשל תקשורת/Timeout או LEVEL_ALREADY_COMPLETED (וכן GAME_ALREADY_COMPLETED כשמתאים), קרא תחילה GET /api/game/progress. אם השלב אכן הושלם, התוצאה השמורה גוברת על המקומית; אם השלב עדיין פתוח והחשבון זהה, אפשר לשגר שוב את אותו עותק תוצאה. אין לנסות מחדש אוטומטית נתונים לא תקינים או שגיאת הרשאה. אין צורך לשחק מחדש כל עוד התוצאה המקורית בזיכרון. אם התחלף החשבון או פגה ההזדהות, אין לשגר תוצאה של חשבון אחר; נקה נתונים וטפל בהזדהות. אין localStorage כתחליף לשמירה.

בזמן SAVING מושבתים מעבר לשלב הבא, Retry ויציאה רגילה עד תשובה/Timeout. לאחר SAVE_FAILED, יציאה דורשת אזהרה שהשמירה לא אושרה והתוצאה עלולה לאבד. סגירת דפדפן/רענון אינם ניתנים למניעה מלאה; בכניסה הבאה השרת קובע את ההתקדמות. אין לשמור תוצאה של כישלון או נטישה. השלמת שלב 5 מחייבת אישור gameCompleted=true לפני הצגת מסך ניצחון וסיכום ההתקדמות; אין שלב 6 או Replay ב־MVP. מסך הצלחה רגיל מציג סיכום דינמי והמשך/סטטוס, מסך כישלון מציג סיבה ו־Retry/תפריט, מסך ניצחון מציג את האוצר, סיכום וחזרה לתפריט. בהתאם להחלטת הצוות להסיר את המכתב האחרון, עוברים ישירות למסך הניצחון ללא מסך מכתב או שלב ביניים.

אישור ניצחון נשען על GameProgressDTO עקבי של החשבון המזוהה: gameCompleted=true, currentLevel=5, completedLevels=[1,2,3,4,5] ותוצאה שמורה אחת לכל שלב. מדדים שמורים גוברים על מדדים מקומיים; עמידות הספינה הסופית נלקחת מתוצאת שלב 3 ולא מ־shipState של שלב 2. אין להמציא מדד חסר או לא תקין. חיוויי הישגים בתצוגה אינם מערכת הישגים נפרדת הנשמרת במסד. אין פעולת מעבר לשלב הבא לאחר שלב 5.

לתיאום E04/E06: במקרה של SAVED עם נתוני התקדמות חסרים או לא עקביים, אין לאפשר מעבר או ניצחון; יש להסדיר דרך התאוששות באמצעות אימות התקדמות מול השרת, ללא שמירה כפולה או עקיפת הזדהות. ממשק ההתאוששות המדויק טרם אושר.

## 9. מודלים, DTOs והתקדמות (שלב 8)

שני אוספים מרכזיים Users ו־GameProgress; קשר 1:1 לפי Users.\_id → GameProgress.userId. ב־Users קיימים אינדקסים ייחודיים ל־username ול־email; ב־GameProgress קיים אינדקס ייחודי ל־userId. מזהים פנימיים ObjectId, תאריכים Date; בתגובות JSON מזהים כמחרוזות ותאריכים ISO 8601 UTC. אין לחשוף passwordHash, סיסמה, או JWT בתוך JSON. שמות האוספים הלוגיים אינם הוראה לשנות שמות אוספים קיימים בפועל ללא תיאום.

| Users             | טיפוס    | ברירת מחדל / כלל                                                                                                                                                                                                            |
| ----------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| \_id              | ObjectId | נוצר אוטומטית                                                                                                                                                                                                               |
| username          | String   | חובה, ייחודי, trim ואז lowercase; כללי פורמט לפי סעיף 11.1                                                                                                                                                                  |
| email             | String   | חובה, עד 254 תווים, ייחודי, כתובת בפורמט תקין, trim ואז lowercase; ייחודיות ללא תלות ברישיות                                                                                                                                |
| passwordHash      | String   | חובה, bcrypt בשרת בלבד                                                                                                                                                                                                      |
| characterName     | String   | חובה, 1–40 Unicode Code Points לאחר trim; אינו חייב להיות ייחודי                                                                                                                                                            |
| tutorialCompleted | Boolean  | false; משתנה ל־true רק לאחר שהמשתמשת מגיעה למסך האחרון של ההדרכה הראשונית ובוחרת "המשך", והשרת מאשר את עדכון הערך. עצם הצגת ההדרכה או פתיחתה מחדש באמצעות Info אינה מסמנת השלמה. השדה אינו מתייחס להוראות הספציפיות לשלבים. |
| createdAt         | Date     | זמן שרת ביצירה                                                                                                                                                                                                              |
| updatedAt         | Date     | זמן שרת בעדכון                                                                                                                                                                                                              |

| GameProgress    | טיפוס          | ברירת מחדל / כלל             |
| --------------- | -------------- | ---------------------------- |
| \_id            | ObjectId       | נוצר אוטומטית                |
| userId          | ObjectId       | חובה, קישור ייחודי לחשבון    |
| currentLevel    | Number שלם     | 1; טווח 1–5                  |
| completedLevels | Array<Number>  | []; רצף עולה ללא כפילות      |
| shipState       | Object או null | null לפני השלמת שלב 2        |
| levelResults    | Array<Object>  | []; תוצאה אחת לכל שלב שהושלם |
| gameCompleted   | Boolean        | false                        |
| updatedAt       | Date           | זמן שרת                      |

הרשמה יוצרת חשבון והתקדמות בתהליך אחד מתואם C02/D02. עדיפות ל־Transaction כאשר תצורת MongoDB תומכת בכך; אם לא, יש להגדיר מנגנון התאוששות בטוח שמונע חשבון חלקי ורשומות כפולות. לא להחזיר הצלחת הרשמה לפני ששניהם אותחלו. אינדקסים ייחודיים מחויבים גם אם יש בדיקה מוקדמת. מנגנון ההתאוששות המדויק טרם נקבע. שמירת tutorialCompleted ב־Users בלבד, ולא כהשלמת שלב.

| השלמות | currentLevel | completedLevels | gameCompleted |
| ------ | ------------ | --------------- | ------------- |
| 0      | 1            | []              | false         |
| 1      | 2            | [1]             | false         |
| 2      | 3            | [1,2]           | false         |
| 3      | 4            | [1,2,3]         | false         |
| 4      | 5            | [1,2,3,4]       | false         |
| 5      | 5            | [1,2,3,4,5]     | true          |

השרת מאמת עקביות: אין דילוגים או כפילויות, currentLevel תואם למספר השלבים שהושלמו, gameCompleted=true רק לאחר כל החמישה. levelResults מקביל לשלבים שהושלמו; shipState תקין לאחר השלמת שלב 2 ונשאר המקור השמור. כל שינוי בעקבות השלמה בפעולה אטומית אחת; אין עדכון עצמאי של currentLevel בצד הלקוח. אין רשומת LevelResults נפרדת. לכל תוצאה שמורה levelId, completedAt (זמן שרת), metrics (רק שדות מותרים). attemptId והיסטוריית ניסיונות כושלים אינם נשמרים ב־MVP. durationMs אינו שדה חובה ואינו חלק מרשימת השמירה הנוכחית.

```json
{
  "id": "674d1234567890abcdef0001",
  "username": "pirate123",
  "email": "maya@example.com",
  "characterName": "Captain Maya",
  "tutorialCompleted": false
}
```

זהו מבנה UserProfile המוחזר בתגובות API עבור המשתמשת עצמה בלבד; אין בכך הרשאה לצפייה בפרופיל של משתמשת אחרת. GameProgressDTO הוא מבנה התקדמות המוחזר למשתמשת המזוהה ומכיל currentLevel, completedLevels, shipState, levelResults, gameCompleted, updatedAt בלבד (ללא \_id ו־userId). דוגמה מלאה לאחר שלב 2:

```json
{
  "currentLevel": 3,
  "completedLevels": [1, 2],
  "shipState": { "shipIntegrity": 85 },
  "levelResults": [
    {
      "levelId": 1,
      "completedAt": "2026-12-03T10:30:00Z",
      "metrics": { "score": 300, "stones": 3 }
    },
    {
      "levelId": 2,
      "completedAt": "2026-12-03T10:45:00Z",
      "metrics": { "shipIntegrity": 85, "waterLevel": 10, "shipReady": true }
    }
  ],
  "gameCompleted": false,
  "updatedAt": "2026-12-03T10:45:00Z"
}
```

Application State ב־React (Context/Hooks): פרופיל והזדהות, עותק התקדמות, מסך, HUD, תוצאה ומצב שמירה. AuthContext ו־ProgressContext הם שמות מוצעים; מצב ניסיון מקומי ב־GameScreen. Game State ב־Phaser: מיקום, אויבים, תקלות, שעונים, מדדים, חידות. Persistent State ב־MongoDB: רק הנתונים המפורטים במודלים. בכניסה לאפליקציה אמת הזדהות ואז טען התקדמות מהשרת. ביציאה/התנתקות/החלפת חשבון נקה מצב מקומי, מנוע ומאזינים; תשובות ישנות מחשבון קודם לא ישפיעו על החשבון החדש. אין שמירת מיקום, מלאי כללי, תקלות פעילות, חידות חלקיות או ניסיונות כושלים.

## 10. העברת מצב הספינה (שלב 9)

shipState הוא אובייקט בעל שדה יחיד shipIntegrity: Number סופי, אחוזים בטווח 0–100, מותר עשרוני; בתוצאת הצלחה בשלב 2 נדרש ערך גדול מ־0. סף הכשירות המשחקי נקבע ב־B07. לפני השלמת שלב 2: null. Phaser מחשב את הערך בזמן הרמת עוגן לאחר עמידה בתנאים. LEVEL_COMPLETED מעביר אותו ל־React, ה־API שומר אותו אטומית יחד עם השלמת שלב 2. metrics.shipIntegrity ו־shipState.shipIntegrity חייבים להיות זהים בשמירת שלב 2. אין לקבל shipState בבקשת השלמת שלב אחר.

בעת כניסה ל־SeaScene, טען את הערך מהשרת לתוך initialData.shipState; אין שינוי של העותק המקורי. פגיעות משנות עמידות מקומית בלבד; כישלון, יציאה או Retry אינם משנים את הערך השמור. גם לאחר התחברות מחדש משתמשים במצב השמור. הצלחת שלב 3 שומרת את shipIntegrity הסופי בתוך levelResults בלבד, ולא מחליפה את shipState של שלב 2. ערך חסר, לא מספרי, מחוץ לטווח או אפס בשלב 3 מונע טעינה; הצג שגיאה ואפשר טעינה חוזרת. אין fallback ל־100%. אין להעביר מים, ציוד, מטען, חורים או תקלות. דוגמה: סיום שלב 2 עם 85 → התחלה ב־85 → נזק ל־40 → Retry ב־85. ערך הדוגמה אינו ערך ברירת מחדל.

## 11. REST API ואבטחה (שלב 10)

REST/JSON, בסיס /api, שירותי HTTP משותפים ב־React (fetch מומלץ אם אין ספרייה קיימת), Express ו־Mongoose בשרת. כל בקשה מוגנת מזוהה באמצעות Middleware; זהות אינה מתקבלת מ־userId בגוף/URL. שימוש ב־HTTPS ב־Production, Content-Type: application/json עבור גוף JSON. תאריכים ISO 8601 UTC. שימוש ב־Cookie בהתאם לפריסה, וב־credentials המתאים בצד הלקוח. אין JWT ב־localStorage או בגוף JSON.

```json
{"success":true,"data":{}}
{"success":false,"error":{"code":"VALIDATION_ERROR",
 "message":"Invalid request data",
 "details":[{"field":"username","message":"Username is required"}]}}
```

בכל תגובה מוצלחת data הוא אובייקט; בשגיאה error כולל code ו־message, ו־details אופציונלי (מערך שדות והודעות). אין חשיפת Stack Trace, שאילתות, סודות, סיסמה או Hash. React מתבסס על code ולא על טקסט הודעה; הודעות תצוגה בטוחות וידידותיות. אין גוף בבקשות GET או logout.

| Method ונתיב                       | גוף בקשה                                 | data בתגובה מוצלחת                               | HTTP / הזדהות                   |
| ---------------------------------- | ---------------------------------------- | ------------------------------------------------ | ------------------------------- |
| POST /api/auth/register            | username, email, password, characterName | { user }                                         | 201; לא                         |
| POST /api/auth/login               | identifier, password                     | { user }                                         | 200; לא                         |
| POST /api/auth/logout              | ללא גוף                                  | {}                                               | 200; ניקוי Cookie גם אם פג תוקף |
| GET /api/auth/me                   | ללא גוף                                  | { user }                                         | 200; כן                         |
| PATCH /api/users/me                | characterName בלבד                       | { user }                                         | 200; כן                         |
| PATCH /api/users/me/tutorial       | { tutorialCompleted: true }              | { user }                                         | 200; כן                         |
| GET /api/game/progress             | ללא גוף                                  | { progress }                                     | 200; כן                         |
| GET /api/game/levels               | ללא גוף                                  | { levels }                                       | 200; כן                         |
| POST /api/game/levels/:id/complete | metrics; shipState רק בשלב 2             | { progress }                                     | 200; כן                         |
| GET /api/game/summary              | ללא גוף                                  | { gameCompleted, completedLevels, levelResults } | 200; כן                         |

user הוא UserProfile; progress הוא GameProgressDTO. בהרשמה ובהתחברות מונפק JWT ב־Cookie; אין החזרת Token ב־JSON. logout מנקה Cookie עם מאפיינים תואמים. סימון ההדרכה אינו פותח שלב; בקשת true חוזרת יכולה להחזיר את המצב הקיים. רשימת levels מכילה בדיוק חמישה פריטים, בסדר העלילתי, כל אחד עם levelId ו־status: COMPLETED, AVAILABLE או LOCKED. נגזרת מהתקדמות בלבד, לא נשמרת כשדה נפרד. כשכל המשחק הושלם אין AVAILABLE. הסיכום מכיל תוצאות שכבר נשמרו, גם אם המשחק טרם הושלם.

```json
{
  "success": true,
  "data": {
    "levels": [
      { "levelId": 1, "status": "COMPLETED" },
      { "levelId": 2, "status": "COMPLETED" },
      { "levelId": 3, "status": "AVAILABLE" },
      { "levelId": 4, "status": "LOCKED" },
      { "levelId": 5, "status": "LOCKED" }
    ]
  }
}
```

### 11.1 חוזה הרשמה, פרופיל והזדהות

| שדה           | ולידציה / כלל                                                                                |
| ------------- | -------------------------------------------------------------------------------------------- |
| username      | חובה; 3–30 תווים; אותיות אנגלית, ספרות, \_ או -; trim ואז lowercase; ייחודי ללא תלות ברישיות |
| email         | חובה; עד 254 תווים; כתובת דוא״ל בפורמט תקין; trim ואז lowercase; ייחודית ללא תלות ברישיות    |
| characterName | חובה; 1–40 Unicode Code Points לאחר trim; לא ייחודי                                          |
| password      | חובה; לפחות 8 תווים ועד 72 בתים ב־UTF-8 (מגבלת bcrypt); אין trim או קיטום                    |
| passwordHash  | bcrypt בלבד; Work Factor מומלץ לפחות 10, בהתאם לביצועים                                      |
| identifier    | חובה בהתחברות; username או email; trim ואז lowercase לפני חיפוש, ללא תלות ברישיות            |
| JWT           | חתימה ותוקף מאומתים בכל נתיב מוגן; תוקף 24 שעות בהתאם לסעיף 11.1.1                           |

**הרשמה — POST /api/auth/register**

גוף הבקשה כולל את כל השדות הבאים:

```json
{
  "username": "pirate123",
  "email": "maya@example.com",
  "password": "<user password>",
  "characterName": "Captain Maya"
}
```

- `username` ו־`email` הם שדות חובה ונדרשים להיות ייחודיים.
- לפני בדיקת ייחודיות ושמירה, `username` ו־`email` עוברים trim והמרה לאותיות קטנות.
- כתובת email חייבת לעמוד בבדיקת פורמט דוא״ל ואורכה לא יעלה על 254 תווים.
- `characterName` חייב להכיל 1–40 Unicode Code Points לאחר trim; אותה שיטת ספירה משמשת בוולידציה ובמודל המשתמש.
- כפילות username מחזירה HTTP 409 עם `USERNAME_TAKEN`.
- כפילות email מחזירה HTTP 409 עם `EMAIL_TAKEN`.
- האינדקסים הייחודיים במסד הנתונים הם אכיפה מחייבת; בדיקה מוקדמת לבדה אינה מספיקה.
- הסיסמה נשמרת באמצעות bcrypt בלבד; אין לשמור או להחזיר סיסמה בטקסט גלוי.
- בהרשמה מוצלחת נוצרת גם רשומת GameProgress ראשונית באותו תהליך מתואם, לפי סעיף 9.

**התחברות — POST /api/auth/login**

גוף הבקשה:

```json
{
  "identifier": "maya@example.com",
  "password": "<user password>"
}
```

- `identifier` יכול להכיל username או email.
- החיפוש מתבצע ללא תלות באותיות גדולות וקטנות; הערך עובר trim ו־lowercase לפני החיפוש.
- אימות הסיסמה מתבצע באמצעות bcrypt.
- משתמש שאינו קיים וסיסמה שגויה מקבלים אותה הודעת שגיאה כללית וקוד `INVALID_CREDENTIALS`.
- התחברות מוצלחת מחזירה את פרטי המשתמש המותרים ומנפיקה Session באמצעות Cookie בהתאם לסעיף 11.1.1.
- אין לשנות או להסיר את שדה `username`; הוא נשאר מזהה ייחודי נפרד גם כאשר המשתמשת מתחברת באמצעות email.

**UserProfile**

כל תגובת User Profile, לרבות הרשמה, התחברות ו־GET /api/auth/me, תכלול את השדות הבאים:

```json
{
  "id": "674d1234567890abcdef0001",
  "username": "pirate123",
  "email": "maya@example.com",
  "characterName": "Captain Maya",
  "tutorialCompleted": false
}
```

- `email` הוא חלק מ־UserProfile המוחזר למשתמשת עצמה בתגובות API המיועדות לחשבונה; אין endpoint המאפשר למשתמשת לצפות בפרופיל של משתמשת אחרת.
- `email` אינו ניתן לעדכון דרך `PATCH /api/users/me` ב־MVP; נתיב זה מעדכן `characterName` בלבד.
- אין לכלול `password`, `passwordHash` או JWT ב־UserProfile או בתגובת JSON.
- email אינו נכלל ב־JWT.
- אין אימות כתובת דוא״ל, איפוס סיסמה או שינוי כתובת email ב־MVP.

החוזה אינו כולל שינוי שם משתמש, שינוי סיסמה או Refresh Token ב־MVP. HttpOnly; Secure ב־Production; SameSite=Lax בהנחת same-site. אם פריסה שונה, יש לתאם CORS, SameSite, HTTPS ו־credentials מחדש (לא להחליש אבטחה בשקט). תצורת פריסה מוצעת לפי §14 במפרט: EC2 אחד עם Express שמגיש את Vite build, כתובת ציבורית אחת, MongoDB Atlas; בחירת השירותים הסופית במסגרת C09/E09. בודקים מקור בקשות משנות מידע ומוסיפים מנגנון CSRF מוסכם; CORS לבדו אינו הגנת CSRF. מנגנון הגנת CSRF מוגדר בסעיף 11.1.2 וייאכף במסגרת D03/D04, כולל register/login/logout, וייבדק במסגרת D09. מגבלת קצב על הרשמה/התחברות ובקשות רגישות; ערכים לפי D09. החזר הודעה כללית לאימות שגוי. סודות במשתני סביבה בלבד. logout מנקה Cookie, אך ללא מנגנון ביטול JWT מרכזי אסימון שהועתק עלול להיות תקף עד תפוגה. אין להציג זאת כביטול כל האסימונים.

### 11.1.1 מדיניות הזדהות וניהול אסימונים (D01)

**הזדהות בגרסת MVP**

- JWT הוא מנגנון ההזדהות הרשמי של גרסת ה־MVP.
- אסימון מונפק לאחר הרשמה או התחברות מוצלחת בלבד.
- חתימת האסימון מתבצעת באמצעות HS256.
- האסימון מכיל את מזהה המשתמש בשדה `sub`, זמן הנפקה `iat` וזמן תפוגה `exp`.
- תוקף האסימון הוא 24 שעות.
- השרת מאמת את החתימה, האלגוריתם והתוקף בכל בקשה מוגנת, ובודק שהחשבון קיים.
- זהות המשתמש נגזרת מהאסימון המאומת בלבד.
- אין לכלול באסימון סיסמה, passwordHash או מידע רגיש.
- אין להחזיר JWT בגוף תגובת JSON או לשמור אותו ב־localStorage או ב־sessionStorage.

**הגדרות Cookie**

| מאפיין   | ערך                                                |
| -------- | -------------------------------------------------- |
| Name     | `off_course_session`                               |
| HttpOnly | true                                               |
| Secure   | true ב־Production; false בפיתוח מקומי באמצעות HTTP |
| SameSite | Lax                                                |
| Path     | `/api`                                             |
| Max-Age  | 86400 שניות                                        |
| Domain   | לא מוגדר — Host-only Cookie                        |

סוד החתימה נשמר במשתנה הסביבה `JWT_SECRET` בשרת בלבד. עבור HS256 נדרש סוד אקראי וחזק באורך של לפחות 256 ביט. אין לשמור ערך אמיתי במאגר Git או להעביר אותו לקליינט.

**פקיעת הזדהות והתנתקות**

- לאחר פקיעת האסימון נדרשת התחברות מחדש.
- Logout מנקה את ה־Cookie באמצעות מאפיינים תואמים, גם אם האסימון פג או חסר.
- ניקוי ה־Cookie אינו מבטל אסימון JWT שהועתק קודם לכן. אסימון כזה עשוי להישאר תקף עד פקיעת תוקפו.
- אין מנגנון Refresh Token או ביטול אסימונים מרכזי בגרסת ה־MVP.
- Refresh Token מתועד בנפרד במשימת D10 מסוג Nice-to-Have. מימושו העתידי יחייב בחינה אבטחתית ועדכון חוזה.

### 11.1.2 הגנת CSRF ותקשורת HTTP

הארכיטקטורה מבוססת Same-Origin. בפיתוח מקומי, React שולח בקשות יחסיות ל־`/api` באמצעות Vite Proxy. ב־Production הלקוח וה־API מוגשים מאותו מקור באמצעות HTTPS.

כל שירותי ה־HTTP משתמשים בשכבת תקשורת משותפת וב־`credentials: "same-origin"`.

בכל בקשה שמשנה מידע, לרבות POST, PATCH, PUT ו־DELETE:

- השרת מאמת התאמה מדויקת של כותרת Origin לערך `CLIENT_URL` שהוגדר בסביבה.
- הלקוח שולח כותרת `X-CSRF-Protection: 1`.
- בקשה בעלת Origin חסר, לא מורשה או כותרת הגנה חסרה או שגויה נדחית באמצעות HTTP 403 וקוד `CSRF_VALIDATION_FAILED`.
- הכללים חלים גם על register, login ו־logout.
- אין לאפשר CORS למקורות חיצוניים במסגרת הארכיטקטורה הנוכחית.
- בקשות GET אינן משנות מידע.

`CLIENT_URL` מכיל את מקור האפליקציה המורשה, כולל scheme ופורט כאשר נדרש. אין לגזור מקור מורשה מכותרות בלתי מהימנות שמתקבלות בבקשה.

הגנת CSRF אינה מחליפה אימות JWT, הרשאות או ולידציית קלט. מגבלות קצב ותרחישי בדיקות אבטחה נוספים יוגדרו במסגרת D09.

### 11.1.3 חוזה נתיבים והגנת מסכים (D01/D04/E02)

| Route         | Screen   | Access                            |
| ------------- | -------- | --------------------------------- |
| `/`           | Welcome  | Public                            |
| `/about`      | About    | Public — מוצע בתיאום E02          |
| `/register`   | Register | Guest only                        |
| `/login`      | Login    | Guest only                        |
| `/onboarding` | Tutorial | Authenticated                     |
| `/status`     | Status   | Authenticated + tutorialCompleted |
| `/gameplay`   | Gameplay | Authenticated + tutorialCompleted |
| `/results`    | Results  | Authenticated + tutorialCompleted |

**כללי ניווט**

- הרשמה מוצלחת מפנה ל־`/onboarding`.
- התחברות מוצלחת מפנה ל־`/onboarding` כאשר tutorialCompleted=false, ול־`/status` כאשר tutorialCompleted=true.
- השלמת ההדרכה מפנה ל־`/status` רק לאחר אישור השרת, בהתאם לסעיף 11.4.
- משתמש שאינו מזוהה ומנסה להיכנס לנתיב מוגן מופנה ל־`/login`.
- משתמש מזוהה שנכנס ל־`/register` או ל־`/login` מופנה בהתאם למצב ההדרכה.
- משתמש שלא השלים הדרכה אינו רשאי לעקוף אותה באמצעות כניסה ישירה לנתיב משחק, תוצאות או סטטוס.
- פתיחה חוזרת של ההדרכה באמצעות Info אפשרית ללא שינוי ערך tutorialCompleted.
- התנתקות מוצלחת מפנה ל־`/`.
- לאחר פקיעת הזדהות והתחברות מחדש אין לחדש ניסיון משחק חלקי. ההתקדמות נטענת מחדש מהשרת.

הגנת נתיבים ב־React משמשת לניהול ניווט וחוויית משתמש בלבד. השרת אוכף הזדהות והרשאות באופן עצמאי בכל API מוגן.

### 11.1.4 ניהול מצב הזדהות ב־React

AuthContext משמש מקור מרכזי למצב ההזדהות בלקוח, באמצעות ממשק משותף:

- `user` — UserProfile או null.
- `authStatus` — loading / authenticated / unauthenticated / error.
- `register` — הרשמה.
- `login` — התחברות.
- `logout` — התנתקות.
- `checkAuth` — אימות מצב ההזדהות מול השרת.

בעת טעינת האפליקציה מתבצעת בקשת GET /api/auth/me לפני הצגת מסכים מוגנים.

| תוצאה                        | התנהגות                                         |
| ---------------------------- | ----------------------------------------------- |
| HTTP 200                     | שמירת UserProfile בזיכרון ומעבר ל־authenticated |
| HTTP 401 UNAUTHORIZED        | ניקוי מידע מקומי ומעבר ל־unauthenticated        |
| שגיאת תקשורת, Timeout או 5xx | מעבר ל־error והצגת אפשרות לבדיקה חוזרת          |

אין להציג מסך מוגן כאשר בדיקת ההזדהות עדיין מתבצעת או כאשר מצב ההזדהות אינו ודאי.

לאחר הזדהות מוצלחת נטענת ההתקדמות באמצעות GET /api/game/progress. השרת נשאר מקור האמת.

בקבלת 401 UNAUTHORIZED מבקשה מוגנת:

- חסימת המשך פעילות מוגנת.
- ניקוי AuthContext ו־ProgressContext.
- ניקוי מצב המשחק והשמדת מופע Phaser פעיל בהתאם לחוזה מחזור החיים.
- הסרת מאזינים וביטול או התעלמות מתשובות השייכות לחשבון הקודם.
- הפניה ל־`/login`.
- טעינה מחדש של התקדמות השרת לאחר התחברות מוצלחת.

HTTP 401 INVALID_CREDENTIALS בבקשת login מטופל כשגיאת טופס ואינו מפעיל את מנגנון ההתנתקות הגלובלי.

בכשל תקשורת בעת logout, יש לחסום גישה למסכים מוגנים ולהבהיר שההתנתקות מהשרת לא אושרה. אין להציג ניקוי Cookie כהצלחה ללא אישור השרת.

### 11.1.5 תיאום בין משימות ומפתחות

- D01 — הגדרת חוזה ההזדהות, האבטחה והאינטגרציה.
- D02 — מודל המשתמש, הרשמה והתחברות (username או email באמצעות `identifier`), bcrypt ואתחול התקדמות בתיאום עם C02.
- D03 — אימות Session באמצעות JWT, Middleware לנתיבים מוגנים, הצמדת זהות המשתמשת לבקשה, GET /api/auth/me, logout, אכיפת הגנת CSRF, עדכון פרופיל עצמי באמצעות PATCH /api/users/me והשלמת הדרכה באמצעות PATCH /api/users/me/tutorial.
- D04 — טפסים, AuthContext, שירותי Auth והגנת נתיבים.
- E02 — שילוב הנתיבים והמסכים במעטפת React.
- E03 — הדרכה ראשונית ומסך סטטוס.
- E06 — שילוב הזדהות, התקדמות ומחזור החיים של המשחק.
- D08/D09 — בדיקות הזדהות ואבטחה.

תיאום השינוי שאושר: D02 אחראית לשדה email במודל, לוולידציית ההרשמה, לאינדקס הייחודי, למיפוי כפילות ל־EMAIL_TAKEN ולתמיכה בהתחברות באמצעות `identifier` המקבל username או email. D03 אחראית לאימות ה־JWT וה־Session, ל־Middleware של נתיבים מוגנים, ל־`GET /api/auth/me`, ל־logout ולהגנת CSRF. D04 מעדכנת את טופסי ההרשמה וההתחברות, הוולידציות בצד הלקוח, שליחת בקשות עם credentials וכותרת CSRF, ואת AuthContext. C02 מוודאת תאימות של יצירת המשתמש ורשומת GameProgress בתהליך האטומי. כל UserProfile, דוגמאות ונתוני Mock חייבים לכלול email.

יצירת משתמש ורשומת GameProgress מתבצעת בתהליך אחד. בהתאם לסעיף 9, העדיפות היא ל־MongoDB Transaction. אין להנפיק JWT או להחזיר הצלחת הרשמה לפני יצירת שתי הרשומות בהצלחה. בחירת מנגנון ההתאוששות במקרה שלא ניתן להשתמש ב־Transaction תתואם במסגרת D02 מול C.

### 11.2 השלמת שלב: גוף בקשה ורשימת שדות מותרת

React מעביר רק metrics שנקבעו לשמירה ו־shipState (בשלב 2 בלבד) מתוך LEVEL_COMPLETED.data.result. levelId בנתיב, attemptId נשאר מקומי, userId נגזר בשרת. כל המדדים בטבלה חובה בגוף API של השלב המתאים; שדות אחרים נדחים. metrics חייב להיות אובייקט. אין לקבל currentLevel, completedLevels, gameCompleted, completedAt או מזהה משתמש מהלקוח.

| שלב | metrics חובה                         | תנאים נוספים                                                               |
| --- | ------------------------------------ | -------------------------------------------------------------------------- |
| 1   | score, stones                        | מספרים שלמים לא שליליים; סף הניקוד 300 לפי A07/C04                                 |
| 2   | shipIntegrity, waterLevel, shipReady | אחוזים סופיים 0–100; shipReady=true; shipIntegrity>0; shipState חובה ותואם |
| 3   | shipIntegrity                        | מספר סופי גדול מ־0 ועד 100; אין shipState                                  |
| 4   | mapCollected                         | Boolean true בהצלחה                                                        |
| 5   | objectiveCompleted                   | Boolean true בהצלחה                                                        |

בגרסת ה־MVP של שלב 5, השלמת המטרה מוגדרת כפתיחת שער המערה לאחר פתרון החידה. בעת הרחבת השלב, ניתן לשנות את תנאי ההצלחה הפנימי ללא שינוי בחוזה ההשלמה מול השרת.

תוצאות היסטוריות שנשמרו במבנה הקודם נתמכות לצורך תאימות לאחור בלבד. בקשות השלמה חדשות משתמשות ב־objectiveCompleted.

```http
POST /api/game/levels/2/complete
Content-Type: application/json
```

```json
{
  "metrics": { "shipIntegrity": 85, "waterLevel": 10, "shipReady": true },
  "shipState": { "shipIntegrity": 85 }
}
```

השרת מאמת מזהה נתיב מספר שלם 1–5, טיפוסי JSON ללא המרה שקטה, סופיות מספרים, מבנים ושדות מותרים. סף הניקוד של שלב 1 אושר ל־300 בתיאום A07/C04; ערכים אחרים שטרם אושרו מחייבים החלטת צוות לפני הפעלת ולידציה התלויה בהם. אין לשכפל ספים שונים בלקוח ובשרת; תיאום בין משימת השלב ל־C04. בדיקות תקינות אינן Anti-Cheat מלא: המשחק בדפדפן ואפשר לזייף דיווח תקין לכאורה.
קבועי הצלחה של C04 מוגדרים בצד השרת ב־`server/src/config/levelCompletionRules.js`, באובייקט `LEVEL_COMPLETION_RULES`.

עבור שלב 1, `level1MinimumScore` מגדיר סף ניקוד מינימלי של 300. קבוע תקין הוא מספר שלם בטוח ולא שלילי (`Number.isSafeInteger`). כאשר הקבוע הנדרש חסר או אינו תקין, לאחר בדיקות הבקשה והזכאות להשלמה, השרת מחזיר `503 SERVICE_UNAVAILABLE` ללא כתיבה או פתיחת שלב. כאשר התוצאה אינה עומדת בסף, מוחזר `400 VALIDATION_ERROR`.

עבור שלב 5, תנאי ההצלחה הוא `objectiveCompleted: true`, ללא תלות במספר החידות. תנאי השלמת המטרה במשחק נקבע במסגרת מימוש השלב.

אין להחיל תנאי הצלחה חדשים בדיעבד על תוצאות שכבר נשמרו.

אלגוריתם השלמה: אמת חשבון ותקינות הבקשה; ודא רשומת התקדמות עקבית והשלב פתוח; בצע עדכון מותנה ואטומי אחד שמסנן לפי userId, currentLevel, gameCompleted=false והיעדר השלמת אותו שלב. העדכון מוסיף completedLevels ו־levelResults (completedAt לפי שרת), מעדכן currentLevel ו־updatedAt, שומר shipState רק בשלב 2, ובשלב 5 מסמן gameCompleted=true ומשאיר currentLevel=5. בדיקה מוקדמת לבדה אינה מספיקה למניעת Race Condition. אם העדכון לא הצליח להתאים רשומה, קרא מצב עדכני וסווג שגיאה. אל תדרוס תוצאה שמורה; החזר progress לאחר שמירה. במקרה אובדן תשובה/בקשה כפולה, React בודק את ההתקדמות ומקבל את התוצאה השמורה כמקור אמת, ולא מקדם שלב נוסף. אין שמירת מצב חלקי או קריאת השלמה מכישלון/יציאה.

### 11.3 קודי תגובה ושגיאה

| HTTP      | code                    | משמעות                      |
| --------- | ----------------------- | --------------------------- |
| 200 / 201 | —                       | הצלחה / יצירת חשבון         |
| 400       | VALIDATION_ERROR        | מבנה או ערך לא תקין         |
| 401       | INVALID_CREDENTIALS     | פרטי התחברות שגויים         |
| 401       | UNAUTHORIZED            | הזדהות חסרה/פגה/לא תקינה    |
| 403       | FORBIDDEN               | פעולה אסורה                 |
| 403       | CSRF_VALIDATION_FAILED  | הגנת CSRF נכשלה             |
| 404       | LEVEL_NOT_FOUND         | מזהה שלב לא קיים            |
| 409       | USERNAME_TAKEN          | שם משתמש תפוס               |
| 409       | EMAIL_TAKEN             | כתובת דוא״ל תפוסה           |
| 409       | LEVEL_LOCKED            | השלב עדיין נעול             |
| 409       | LEVEL_ALREADY_COMPLETED | השלב כבר הושלם              |
| 409       | GAME_ALREADY_COMPLETED  | המשחק כבר הסתיים            |
| 409       | PROGRESS_STATE_INVALID  | רשומת התקדמות חסרה/לא עקבית |
| 429       | RATE_LIMIT_EXCEEDED     | חריגה מקצב                  |
| 500       | INTERNAL_ERROR          | שגיאת שרת                   |
| 503       | SERVICE_UNAVAILABLE     | שירות לא זמין זמנית         |

NETWORK_ERROR ו־REQUEST_TIMEOUT הם קודים מקומיים בלקוח ולא סטטוס HTTP. זמן המתנה לבקשה חייב להיות סופי; ערך מדויק לפי E06. 401 מפעיל טיפול הזדהות וניקוי מידע מקומי, 400/403 אינם מצדיקים Retry עיוור, 409 של השלמה דורש בדיקת התקדמות, ו־500/503/Timeout עשויים לדרוש בירור מצב לפני ניסיון חוזר. אין להציג הצלחה כשלא התקבל אישור אמין מהשרת. סיווג שגיאה לא מזוהה יוצג כשגיאה טכנית כללית. קדימות שגיאות ב־`POST /api/game/levels/:id/complete` (C04/D03): מוחזרת השגיאה הראשונה שמתגלית לפי סדר הבדיקות הבא. הסדר אינו משנה את החובה למנוע שמירה לא מורשית ואינו קובע קדימות כללית לכל נתיבי ה־API.

| קדימות | בדיקה שנכשלה                                                  | HTTP / code                 |
| ------ | ------------------------------------------------------------- | --------------------------- |
| 1      | CSRF                                                          | 403 CSRF_VALIDATION_FAILED  |
| 2      | תחביר JSON                                                    | 400 VALIDATION_ERROR        |
| 3      | הזדהות ואימות חשבון                                           | 401 UNAUTHORIZED            |
| 4      | מזהה שלב שאינו 1–5 בייצוג עשרוני קנוני                        | 404 LEVEL_NOT_FOUND         |
| 5      | מבנה הבקשה, מדדים ו־shipState לפי השלב (ללא הספים שטרם נבדקו) | 400 VALIDATION_ERROR        |
| 6      | רשומת התקדמות חסרה או לא עקבית                                | 409 PROGRESS_STATE_INVALID  |
| 7      | המשחק כבר הושלם                                               | 409 GAME_ALREADY_COMPLETED  |
| 8      | השלב כבר הושלם                                                | 409 LEVEL_ALREADY_COMPLETED |
| 9      | השלב אינו השלב הפתוח                                          | 409 LEVEL_LOCKED            |
| 10     | קבוע הצלחה נדרש חסר או לא תקין                                | 503 SERVICE_UNAVAILABLE     |
| 11     | תוצאה שאינה עומדת בסף או בתנאי ההצלחה המוגדר                  | 400 VALIDATION_ERROR        |

תקלות תשתית עשויות לעצור את הבקשה בעת התרחשותן. אם העדכון האטומי לא התאים לרשומה, יש לקרוא מחדש את ההתקדמות ולסווג לפי בדיקות 6–9; אם השלב עדיין זמין אך לא ניתן לאשר את העדכון, מוחזר 503 ללא ניסיון כתיבה חוזר עיוור.

### 11.4 תהליך השלמת ההדרכה הראשונית

1. לאחר שהמשתמשת השלימה את תוכן ההדרכה וביצעה את פעולת ההשלמה הסופית שהוגדרה בממשק, React שולח בקשת PATCH /api/users/me/tutorial עם tutorialCompleted: true.

2. React ממתין לתשובת HTTP 200 שבה data.user.tutorialCompleted === true. רק לאחר קבלת אישור זה ניתן לסגור את ההדרכה ולהמשיך לזרימת האפליקציה הרגילה. אם התקבלה תשובה שאינה מאשרת true, אין לסגור את ההדרכה.

3. במקרה של 401 יש לבצע טיפול בהזדהות וניקוי מידע מקומי. בשגיאות 400/403 אין לבצע Retry עיוור. במקרה של 429 אין לבצע ניסיון חוזר מיידי, ויש לפעול לפי מדיניות Rate Limit שאושרה.

4. במקרה של תוצאה לא ודאית, כגון NETWORK_ERROR, REQUEST_TIMEOUT או 500/503, React בודק תחילה את מצב המשתמש באמצעות GET /api/auth/me.
   - אם השרת מחזיר tutorialCompleted=true, ניתן להמשיך.
   - אם השרת מחזיר tutorialCompleted=false, ההדרכה נשארת פתוחה וניתן לנסות שוב בהתאם לכללי ההזדהות והגבלת הקצב.
   - אם גם בדיקת המצב נכשלת, אין להניח שההדרכה הושלמה ואין לסגור אותה.

5. אם המשתמשת יוצאת מהאפליקציה לפני ביצוע פעולת ההשלמה, אין לשלוח בקשת השלמה. בכניסה הבאה ההדרכה תוצג בהתאם לערך השמור בשרת.

6. בקשת PATCH חוזרת עם tutorialCompleted=true אינה יוצרת השלמה נוספת. השרת רשאי להחזיר את המצב הקיים, בהתאם לחוזה הקיים.

7. פתיחה חוזרת באמצעות Info אינה שולחת בקשת השלמה נוספת ואינה משנה את הערך השמור.

8. השלמת ההדרכה אינה משנה את GameProgress ואינה פותחת שלבים. פתיחת שלבים נשארת כפופה להתקדמות שאושרה על ידי השרת.

**דוגמת בקשה:**

```http
PATCH /api/users/me/tutorial
Content-Type: application/json
```

```json
{
  "tutorialCompleted": true
}
```

**דוגמת תשובה מוצלחת (HTTP 200):**

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "674d1234567890abcdef0001",
      "username": "pirate123",
      "email": "maya@example.com",
      "characterName": "Captain Maya",
      "tutorialCompleted": true
    }
  }
}
```

## 12. מערכות משחק משותפות (שלב 11)

כל מערכת תשרת את השלבים הרלוונטיים בלבד; לא נדרש שכל מערכת תהיה מחלקה או מנוע מורכב. יש להעדיף תשתיות הקיימות ב־Phaser ולא לשכפל קוד. חתימות להלן מגדירות התנהגות וממשק מוצע מאושר; שמות קבצים וסוגי אובייקטי Phaser פנימיים לפי המאגר. כל מערכת בעלת משאבים מתמשכים תתמוך בפעולות הרלוונטיות start(), update(deltaMs), pause(), resume(), reset(), destroy(). זמן במילישניות, חישוב תלוי delta ולא FPS. ניקוי משאבים באחריות מי שיצר אותם.

| מערכת              | חוזה ותפקיד                                                      | Issues      |
| ------------------ | ---------------------------------------------------------------- | ----------- |
| Input System       | קלט מקלדת/עכבר; ניתוב לפי מצב ועדיפות פעולה                      | A03/A04/B04 |
| Movement System    | תנועה, כיוון, נרמול אלכסוני, אנימציות idle/walk/run בהתאם לנכסים | A04         |
| Collision System   | רישום התנגשויות/חפיפות, ביטול רישומים, Spawn ומכשולים            | A04         |
| Interaction System | register עם זמינות, טווח, הנחיה ו־callback; AUTO/MANUAL          | B02         |
| Collectible System | איסוף אוטומטי/ידני, מניעת איסוף חוזר                             | B02/A06     |
| Timing System      | סמן, יעד, דיוק ומספר הצלחות, callback                            | B01         |
| Timer System       | start/pause/resume/reset/destroy; זמן משחק בלבד                  | A03/B01     |
| Obstacle System    | רישום מכשולים ואזורי סכנה; השפעה לפי חוקי הסצנה                  | A04/שלבים   |
| Projectile System  | spawn(config), destroy; תנועה, פגיעה וניקוי משותפים              | A06/C06     |
| Metric System      | setMetric(id,value), getMetric(id); אירועים מוסכמים              | B03/שלבים   |
| Level Manager      | Game Controller, תוצאה יחידה, ניהול ניסיון                       | A03         |
| Pause Manager      | pause/resume לכל המערכות הפעילות                                 | A03/B04     |

### 12.1 קלט ותנועה

| קלט                     | פעולה                       |
| ----------------------- | --------------------------- |
| ArrowUp/Down/Left/Right | תנועה או ניווט ספינה        |
| E                       | אינטראקציה                  |
| Space                   | פעולה ראשית או תזמון        |
| R                       | פעולה משנית לפי שלב         |
| P                       | השהיה/חידוש                 |
| Pointer / לחיצה שמאלית  | כיוון, בחירה ופעולה לפי שלב |
| A ו־D                   | שאיבה לסירוגין בשלב 2       |

מקש Escape שמור ליציאה ממצב Fullscreen בלבד, באמצעות מנגנון הדפדפן. אין להשתמש במקש זה לצורך Pause, Resume, סגירת חלוניות או שינוי מצב המשחק. יציאה ממסך מלא אינה משפיעה על מצב המשחק או על החלונית הפעילה.

קלט משחק רק ב־RUNNING; תפריטים בהתאם למצב. אתגר תזמון פעיל מקבל קדימות על Space רגיל; לחיצה אחת לא מפעילה פעולות מתנגשות. נקה מצב מקשים לחוצים בהשהיה/יציאה לפי הצורך; מנע גלילה בחצים ו־Space רק כשהקלט שייך למשחק. אין לקבע מקש ייחודי לשלב בתוך מערכת כללית. אין להפריע לקלט טפסים/מיקוד React. תנועה משותפת בשלבים 1,2,4,5; ניווט ספינה בשלב 3 ייחודי. שמור על קנה מידה, depth sorting ו־Spawn בהתאם לנכסים ומפת Tiled.

```javascript
createMovementSystem({ scene, player, walkSpeed, runSpeed });
```

### 12.2 אינטראקציה ואיסוף

```javascript
interactionSystem.register({
  id: "water-pump",
  target: pumpObject,
  mode: "MANUAL",
  range: 50,
  prompt: "Press E to use the pump",
  isAvailable: () => true,
  onInteract: () => {
    /* Scene-specific action */
  },
});
```

id ייחודי לניסיון, target אובייקט פנימי של Phaser, mode=AUTO או MANUAL. AUTO פועל בחפיפה; MANUAL רק בטווח (range ביחידות עולם המשחק) ובלחיצה E, לאחר בדיקת isAvailable. prompt לתצוגה; onInteract מבצע פעולה של הסצנה. כשכמה זמינים: יעד אחד לפי קרבה וכלל קדימות עקבי; מניעת הפעלה כפולה והגדרת חזרתיות רק למנגנונים שנועדו לכך. נקה רישום בעת הסרת אובייקט/סצנה. API להסרה, ייצוג חזרתיות וכלל שוויון מרחק ייקבעו ב־B02 בתיאום A04/B03, בלי לשנות את החוזה המוסכם. מיקום ההודעה (Phaser או React) בתיאום; אין להציג פעמיים.

### 12.3 אתגרי תזמון

```javascript
timingSystem.start({
  speed: 0.8, targetStart: 0.6, targetEnd: 0.8,
  requiredHits: 3, onAttempt: handleAttempt,
  onComplete: handleComplete
});
// Result of one attempt (illustration)
{ success: true, accuracy: 0.9, position: 0.71 }
```

speed קצב יחידות טווח לשנייה, חיובי; targetStart/targetEnd בטווח 0–1 עם התחלה קטנה מהסוף; requiredHits מספר שלם חיובי. position בטווח 0–1; success אם הסמן באזור המטרה, accuracy בטווח 0–1 לפי מרחק ממרכז האזור, 1 במרכז ו־0 מחוץ לו. ערך accuracy=0.9 בדוגמה להמחשה בלבד; פונקציית דיוק מדויקת וספי הצלחה, תנועה/חזרת סמן, התנהגות החטאה, ומתי נספרת לחיצה נוספת, יוגדרו במסגרת B01 בתיאום B06/C06. onAttempt לכל לחיצה תקינה, onComplete פעם אחת בהשלמה. תמיכה בהשהיה, חידוש ואיפוס; אין קלט כפול. Phaser קובע משמעות התוצאה (תיקון, נזק, חידה). תיקון חור לא משהה את שאר הספינה; הצפה ותקלות ממשיכות עד Pause אמיתי. בשלב 3 הקרב חובה: נדרשת הטבעה של 2 ספינות אויב. שלב 5 משתמש במערכת רק לפי E05.

### 12.4 מערכות עזר והגדרות שלבים

Projectile משותף לתנועת אבנים ופגזים: spawn(config) לפי כיוון, מהירות, טווח/משך חיים ופעולת פגיעה; הסרה בפגיעה/גבול/תפוגה, מניעת ניקוד כפול ושחרור משאבים. פרטי config וסוגי פגיעה ייסגרו ב־A06/C06. Timer System מתבסס על זמן משחק ומפסיק בזמן Pause. Obstacle ו־Collision מטפלים בחפיפות/אזורים, אך השפעה (עיכוב, נזק, חסימה, פסילה) מוגדרת בסצנה. Metric System משמש שכבת עזר לערכים מקומיים ואירועים, לא מקור אמת נוסף. הגדרות קבועות בקובצי config ומפות, לא ב־DB. רישום/מיקום אובייקטים, ספי קושי, פיזיקה, מהירות ונזק ייקבעו במשימות השלבים.

**החלטת צוות — הפרדה זמנית של מערכת Projectile:**

בשלב האינטגרציה הנוכחי יישמרו שני מימושים נפרדים: `townProjectileSystem.js` עבור שלב 1 ו־`projectileSystem.js` עבור שלב 3. ההפרדה נועדה לצמצם סיכוני אינטגרציה ולשמר את המשחקיות הקיימת. איחוד המימושים למערכת משותפת יתבצע במסגרת Refactoring עתידי, בתיאום בין בעלי המשימות A06 ו־C06 ובכפוף לבדיקות רגרסיה.

שלב 1: מרדף Waypoints, איסוף אבנים והפחתת מלאי בזריקה; פגיעה מנוקדת פעם אחת, החטאה לא. שלב 2: ספינה עוגנת ללא סערה; מצב פנימי shipIntegrity, waterLevel, repairProgress, activeFaults, availableSupplies, carriedItem, securedCargo, isReadyToSail. תקלות ACTIVE/IN_PROGRESS/RESOLVED עם מזהה, סוג, מיקום וחומרה, מנגנון יצירה שמאפשר להשלים, שאיבה A/D, תיקון מתוזמן ומטען. שלב 3: כיוון/מהירות, מפגעים, מצפן, Cooldown, עגינה; נדרשים הטבעת 2 ספינות אויב ואיסוף 3 מפתחות לפתיחת שער הנמל. שלב 4: מסלולי סיור, טווח וזווית ראייה, חסימת קו ראייה וחיווי סכנה; איפוס שומרים ומפה. שלב 5: מזהי חידות, מצב התחלתי, פעולות, תנאי פתרון ותוצאה; מעבר נפתח רק לאחר חידה נדרשת. הרכב חידות ומלכודות טרם נקבע. תיקון מפרשים, אזעקה ובריחה מהמבצר ושדרוגי מצפן הם הרחבות עתידיות, לא דרישות A02.

### 12.5 Shared Game Configuration – תשתית הגדרות משותפת

תיקיית `client/src/game/config/` מרכזת הגדרות וקבועים משותפים למנוע המשחק. מטרתה לספק מקור אחיד לשמות אירועים, מצבי משחק, מיפוי שלבים והגדרות Phaser, ולמנוע כפילות והגדרות עצמאיות בסצנות.

כל הסצנות ורכיבי תשתית המשחק ישתמשו בהגדרות המשותפות בהתאם לתפקידם. אין להגדיר מחדש ערכים שכבר קיימים בקבצים אלה ללא צורך ותיאום.

**קבצים ואחריות:**

| קובץ               | אחריות                                                                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gameConfig.js`    | יצירת הגדרות Phaser באמצעות `createGameConfig(parent, scenes)`. מרכז את סוג המנוע, ממדי המשחק, התאמת התצוגה, צבע הרקע, הגדרות Physics ורישום הסצנות. |
| `gameEvents.js`    | מקור מרכזי לשמות 15 האירועים המשותפים המוגדרים בסעיף 6. האירועים מוגדרים באמצעות `GAME_EVENTS` ואינם ניתנים לשינוי.                                  |
| `gameStates.js`    | מקור מרכזי למצבי מחזור החיים המוגדרים בסעיף 5: `LOADING`, `READY`, `RUNNING`, `PAUSED`, `COMPLETED`, `FAILED`, `DESTROYED`.                          |
| `levelRegistry.js` | מיפוי מרכזי בין `levelId` מספרי 1–5 לבין מפתחות הסצנות, בהתאם לטבלת השלבים בסעיף 4. מספק `isValidLevelId()` ו-`getSceneKey()` לשימוש בתשתית המשחק.   |

**כללי שימוש:**

1. אין להגדיר שמות אירועים עצמאיים כאשר קיים אירוע מתאים ב-`GAME_EVENTS`.
2. אין להשתמש במחרוזות עצמאיות למצבי המשחק במקום `GAME_STATES`.
3. בחירת סצנה לפי שלב תתבצע באמצעות `levelRegistry` ולא באמצעות מיפוי כפול ברכיבים אחרים.
4. יצירת מופע Phaser תשתמש בהגדרות המשותפות של `gameConfig.js`.
5. שינוי בקבועים או במיפוי המשותף מחייב בדיקת השפעה על כלל הצרכנים ותיאום לפני שינוי חוזה.

הגדרות משותפות אלה משלימות את החוזים בסעיפים 2, 4, 5 ו-6 ואינן מחליפות אותם.

## 13. נתוני דמה ובדיקות (שלב 12)

Mock fixtures משותפים תואמים למבנים האמיתיים, בשימוש בפיתוח/בדיקות בלבד. React יכול לעבוד מול Mock API ו־Mock Events, Phaser מול Mock Initial Data ו־Sandbox (A03), Backend מול Mock Requests/Postman, HUD מול אירועי דמה. אין מצב Mock עוקף Auth ב־Production. דוגמאות אינן ברירות מחדל של המשחק ואינן מידע רגיש.

```javascript
export const mockNewUser = {
  id: "674d1234567890abcdef0001",
  username: "pirate123",
  email: "maya@example.com",
  characterName: "Captain Maya",
  tutorialCompleted: false,
};
export const mockInitialProgress = {
  currentLevel: 1,
  completedLevels: [],
  shipState: null,
  levelResults: [],
  gameCompleted: false,
  updatedAt: "2026-12-03T10:00:00Z",
};
export const mockReturningUser = { ...mockNewUser, tutorialCompleted: true };
export const mockTownResult = { metrics: { score: 300, stones: 3 } };
export const mockShipRepairResult = {
  metrics: { shipIntegrity: 85, waterLevel: 10, shipReady: true },
  shipState: { shipIntegrity: 85 },
};
export const mockSeaStartData = {
  levelId: 3,
  initialData: { shipState: { shipIntegrity: 85 } },
};
export const mockSaveError = {
  success: false,
  error: { code: "SERVICE_UNAVAILABLE", message: "Could not confirm progress" },
};
export const mockUnauthorizedError = {
  success: false,
  error: { code: "UNAUTHORIZED", message: "Authentication required" },
};
export const mockEmailTakenError = {
  success: false,
  error: { code: "EMAIL_TAKEN", message: "Email is already in use" },
};
```

```javascript
const at = "2026-12-03T10:45:00Z";
const saved = (levelId, metrics) => ({ levelId, completedAt: at, metrics });
export const mockLevel3Progress = {
  currentLevel: 3,
  completedLevels: [1, 2],
  shipState: { shipIntegrity: 85 },
  levelResults: [
    saved(1, mockTownResult.metrics),
    saved(2, mockShipRepairResult.metrics),
  ],
  gameCompleted: false,
  updatedAt: at,
};
export const mockCompletedGame = {
  ...mockLevel3Progress,
  currentLevel: 5,
  completedLevels: [1, 2, 3, 4, 5],
  gameCompleted: true,
  levelResults: [
    ...mockLevel3Progress.levelResults,
    saved(3, { shipIntegrity: 45 }),
    saved(4, { mapCollected: true }),
    saved(5, { objectiveCompleted: true }),
  ],
};
// Puzzle count 4 is illustrative; update after E05 approval.
```

בדיקות יחידה לפונקציות, Component Tests ל־React, Integration בין שכבות ו־E2E למסע המלא. Postman לפי המפרט; Vitest, React Testing Library, Supertest ו־Playwright הם המלצות בלבד, בכפוף לכלים שכבר קיימים ולתיאום הצוות. בדיקות שרת על DB נפרד, ללא סודות או משתמשים אמיתיים. כל Issue בודק חוזים לפני PR, ושינוי ממשק נבדק מול כל הצרכנים. בדיקת שלב גם בידי מפתחת אחרת. רשימה להלן היא דרישות בדיקה, לא תוצאות שעברו.

| תחום / Issues                                  | תרחישי קבלה נדרשים                                                                                                                                              |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lifecycle — A03/A08/A09/B04                    | טעינת 5 סצנות; שעונים לא מתחילים לפני Start; Pause/Resume מלאים; Retry מאתחל נתונים; Exit מנקה מנוע; אין מאזינים/שעונים כפולים; כשל טעינה וניקוי; פעולות מתחרות |
| Event Bus/HUD — B03/B08/A07–E07                | ערכים ראשוניים, תצורות שונות, סינון ניסיון ישן, תוצאה כפולה, ערך שגוי, הסרת תקלה, SHIP_READY יחיד; ניקוי בעת החלפת ניסיון                                       |
| Auth/DB — C02/D02/D03/D04/D09                  | הרשמה ואתחול; שם כפול ורשומת התקדמות כפולה; כשל חלקי באתחול; כניסה שגויה; JWT חסר/פג; בידוד שני חשבונות; אין Hash; CSRF ו־Rate Limit                            |
| Progress — C03/C04/C08/E06                     | השלמות 1–5; דילוג, Replay ובקשות מקבילות; כישלון/נטישה ללא שמירה; נתונים שגויים; Retry שמירה; תשובה אבדה לאחר כתיבה; רענון; החלפת חשבון                         |
| Ship — B07/B08/C05/C07/C08                     | שמירה בשלב 2; טעינת 3; נזק ואיפוס לערך המקורי; נתון חסר/לא תקין; התחברות חוזרת; אי־דריסה בסיום 3                                                                |
| Game — A05–A07/B05–B07/C05–C07/D05–D07/E05/E07 | תנאי הצלחה וכישלון; איסוף חד־פעמי; תיקון במקביל להצפה; קרב ומפתחות חובה בשלב 3; הסתרה; חידות/מלכודות; הוראות מספיקות למפתחת אחרת                                          |
| E2E/Deployment — E08/E09/A09/C09/D09           | הרשמה עד אוצר ומסך ניצחון ישיר ללא מכתב; סיכום שמור; יציאה/כניסה; Chrome/Edge, שינוי גודל ומיקוד מקלדת; URL ציבורי ב־AWS עם HTTPS וללא תקלות קריטיות            |

בדיקות קבלה נוספות ל־E04/E06: הוראות לפני כל ניסיון, Start רק לאחר READY, חסימת ניווט בזמן SAVING, כישלון ללא בקשת השלמה, עדיפות למדדים שמורים, חסימת מעבר או ניצחון בהתקדמות לא עקבית, ניצחון ישיר לאחר אישור השלמת כל חמשת השלבים ללא מכתב, עמידות סופית מתוצאת שלב 3 וללא שלב 6. בדיקת התאוששות מ־SAVED לא עקבי לאחר תיאום הממשק.

בדיקות קבלה נוספות ל־C04/D03: בקשות עם שגיאות חופפות לפי סדר סעיף 11.3 (לרבות CSRF מול JSON פגום, נתונים לא תקינים מול שלב נעול, ושלב נעול מול קבוע חסר); קבוע חסר או לא תקין בשלב פתוח מחזיר 503 ללא שינוי התקדמות; קבוע תקין ותוצאה שאינה עומדת בו מחזירים 400 ללא שינוי; תוצאה תקינה העומדת בקבוע מאפשרת השלמה בכפוף לכל יתר התנאים.

## 14. מיפוי תכולה ותלויות

| Issue   | תוצר הנוגע לחוזה                                                   |
| ------- | ------------------------------------------------------------------ |
| A01/A02 | סביבת עבודה; מסמך חוזים, אישור חמש המפתחות ו־Mock Data תואם        |
| A03/A04 | GameHost, Controller, Event Bus, Sandbox, ניקוי, תנועה/קלט/התנגשות |
| A05–A07 | מרדף, אבנים ו־Projectile משותף, HUD ותוצאות                        |
| A08/A09 | אינטגרציה של 1 ובדיקת מנוע/דפדפנים                                 |
| B01/B02 | Timing, Interaction ו־Collectible                                  |
| B03/B04 | HUD גנרי, השהיה והגדרות/יציאה                                      |
| B05–B07 | ספינה, תקלות, תיקון, שאיבה, מטען ו־shipState                       |
| B08/B09 | מעבר 2→3, HUD בכל השלבים, איזון ומקרי קצה                          |
| C01/C02 | מודלים וחוזה התקדמות, MongoDB ואתחול משותף עם D02                  |
| C03/C04 | קריאת התקדמות/הדרכה/שלבים/סיכום, שמירה אטומית                      |
| C05–C07 | ניווט, קליעים ותזמון משותפים, עגינה ו־HUD                          |
| C08/C09 | אינטגרציית DB/API ופריסת AWS                                       |
| D01–D04 | חוזה Auth, מודל, Session/Middleware, טפסים ו־Context               |
| D05–D07 | מבצר, זיהוי, חלק מפה ותוצאה                                        |
| D08/D09 | בדיקות הזדהות, שלב 4 ואבטחה                                        |
| E01–E04 | נכסים ועיצוב, שלד React, סטטוס/הדרכה, הוראות ותוצאות               |
| E05/E07 | תכנון ומימוש חידות המערה, תוצאות                                   |
| E06     | חיבור כל הרכיבים, Auth, Progress API, GameHost, HUD, Pause, שמירה  |
| E08/E09 | אינטגרציית כל השלבים, קבלה, פריסת לקוח ותיעוד                      |

GET /api/game/levels ו־GET /api/game/summary באחריות C03, צרכנים E03/E04/E06; שימוש ב־Projectile משותף ב־A06/C06; תיאום B04→E06. אין צורך להוסיף Issues חדשים רק לצורך אלה. נוסחי תיקון המשימות הם תוצר נפרד מהמסמך, ויש ליישמם ידנית לאחר אימות מספרי GitHub. לא בוצעו שינויים במאגר.

## 15. פערים, הסתייגויות והחלטות להשלמה

לא נמצאה סתירה מהותית בין הארכיטקטורה שאושרה לבין מסמכי v4.0, אך אין להסיק מכך שהקוד כבר תואם. נמצאו נקודות תיאום שאינן סגורות במלואן. אין להשלים אותן באופן חד־צדדי.

| נושא                          | מצב והמשך נדרש                                                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SHIP_READY מול METRIC_CHANGED | הוכרע בשלב 11: אירוע SHIP_READY מעדכן shipReady; אין כפילות. isReadyToSail פנימי.                                                                                        |
| LEVEL_STARTED במפרט           | הדיוק המאושר: מדדים ראשוניים לפני LEVEL_READY; LEVEL_STARTED רק במעבר ל־RUNNING.                                                                                         |
| CSRF והפריסה                  | עקרונות אושרו; מנגנון CSRF מדויק, Cookie/CORS וסביבת פריסה דורשים תיאום D01/D03/D04/D09/C09/E09.                                                                         |
| אתחול חשבון                   | Transaction מועדף; אם אינו נתמך, C02/D02 קובעות התאוששות בטוחה לפני מימוש.                                                                                               |
| Game Controller               | קוד INVALID_STATE ודוגמאות החזרה מאושרים; קודי כשל טעינה/ניקוי, ערכי getState ללא מופע, סדר טיפול בפקודות מתחרות ודרך חשיפת attemptId לפני אירועים דורשים תיאום A03/E06. |
| HUD / אינטראקציה              | מיקום ההודעה, מזהה חיווי ליעד נוסף, שיטת עדכון מטרות/הוראות, תוויות וטווחים לפי B02/B03/E04 והשלבים.                                                                     |
| Timing / Projectile           | חתימות בסיס מאושרות; פרטי תצורה, ספי דיוק, החטאה, מדיניות שחרור והקשר callbacks לפי B01/A06/C06.                                                                         |
| ערכי משחק                     | למעט סף 300 בשלב 1 ותנאים שנקבעו במפורש, ספי משחק ופרטי מימוש נקבעים במשימות השלבים. C04 מתאם שדות ולידציה עם המשימות.                                                             |
| Milestones                    | מרכז המשימות מציין שיוכים חריגים D01→M4, E01/E02→M5; דורש אישור תיקון תכנון. תאריכי יעד אינם מחייבים עד אישור הצוות.                                                     |
| GitHub / כלים                 | ניסיון קריאת Issues במאגר Off-Course-Game/off-course נדחה; מספרי Issues, מבנה קוד, גרסאות ותלויות לא אומתו. בדקו dev והקבצים לפני כתיבת קוד.                             |

פערי E04: יש לעדכן את Game Design v4.0 ואת דרישות המשימות הרלוונטיות להסרת המכתב האחרון; לתאם E04/E06 את ממשקי הרכיבים וההתאוששות; לתאם E01/E04 שימוש בנכסים משותפים, רישוי ושמירת יחס המידות של Panel; ולאמת את הוראות המקשים מול מימושי השלבים. אין לקבוע כאן מקשים, נתיבי נכסים או שינויי עיצוב חדשים ללא אישור.

## 16. ניהול גרסאות, שינויים וסיום A02 (שלב 13)

מסמך החוזים הרשמי והיחיד של הפרויקט הוא `docs/integration-contracts.md` במאגר GitHub. קובץ זה הוא מקור האמת לעדכוני החוזה, ויש לסמן בו מספר גרסה ותאריך עדכון. לאחר כל עדכון גרסה של המסמך ב-GitHub, יש לעדכן גם את עותק העזר במקורות פרויקט OFF COURSE ב-ChatGPT, כדי שישקף את הגרסה העדכנית. עותק זה אינו מקור אמת נפרד. קובץ הוראות פרויקט נפרד מיועד להגדרות הפרויקט, לא לקוד. גרסה 1.0 היא בסיס התכנון; Approved רק לאחר אישור כל חמש המפתחות. תיקון תיעוד שאינו שובר תאימות מעלה PATCH (למשל 1.0.1); הרחבה תואמת מעלה MINOR (למשל 1.1); שינוי שובר תאימות מעלה MAJOR. גרסה 2.0.0 מתעדת שינוי שובר תאימות שאושר ב־14 בדצמבר 2026: Email הוא שדה חובה בהרשמה, ו־POST /api/auth/login מקבל identifier המאפשר התחברות באמצעות username או email. גרסה 2.1.0 (16 בדצמבר 2026) מוסיפה את סדר קדימות השגיאות בנתיב השלמת שלב ואת מדיניות Fail Closed לקבועי הצלחה חסרים או לא תקינים, ללא שינוי במבנה הבקשה או התשובה. ערכי A07/E05 נותרו פתוחים. גרסה 4.0.0 (28 בדצמבר 2026) משנה את תנאי ההצלחה בשלב 3: נדרשות הטבעה של 2 ספינות אויב ואיסוף 3 מפתחות לפני העגינה. אין שינוי במבני REST, DTO, Event Bus או במדדים הנשמרים. גרסה 3.0.0 אושרה כשינוי MAJOR משום שהסרת מסך המכתב משנה דרישת סיום מחייבת של צרכני החוזה; אין שינוי במבני REST, DTO או Event Bus. סיווג גרסה 3.0.0 והעדכון אושרו על ידי כל חמש המפתחות ב־17 בדצמבר 2026. מקור העדכון: החלטת הצוות כפי שדווחה ב־docs/mission-result-screens.md ב־PR #72 ובקשת העדכון הנוכחית. אין להחליף מסמך קיים או לשנות חוזה ללא תיאום. שינויים: זהה צורך → בדוק צרכנים/Issues → אישור צוות → עדכן חוזה → Branch משימה מתוך dev → בדיקות ו־Review → מיזוג ועדכון מקורות. שינוי תכולה אינו מחייב פיתוח ישיר ב־main/dev.

תנאי סיום A02: כל חמש המפתחות מאשרות את המסמך; כל שלב יכול לפתח מול חוזה ונתוני דמה; התיעוד הועלה למאגר ב־PR, בדיקה על ידי מפתחת אחרת, בדיקות רלוונטיות עוברות ומיזוג ל־dev. Branch לדוגמה feature/<issue-number>-integration-contracts (החליפו במספר אמיתי). Commit מוצע: docs: define shared game and API integration contracts. לא נדרש לבצע את כל בדיקות המשחק בשלב תכנון A02, אלא לאמת חוזים/דוגמאות; יתר הבדיקות במשימות המימוש. אין לסמן Issue Done טרם קיום תנאי הקבלה. הגישה של העוזר ל־GitHub היא לקריאה בלבד; המפתחות מבצעות את השינויים בפועל.
