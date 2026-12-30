# OFF COURSE — Backend Deployment (C09 / #26)

תאריך אימות: 30.12.2026. סטטוס: פריסת Backend ראשונית פעילה; טרם אושרה לשחרור ציבורי מלא.

## 1. תשתית ותחום אחריות

| רכיב | ערך |
| --- | --- |
| AWS Region | `eu-north-1` (Stockholm) |
| Elastic Beanstalk Application | `off-course-api` |
| Environment | `off-course-production` |
| Platform | Node.js 24 on Amazon Linux 2023, v6.12.9 (x86_64, Single Instance) |
| Artifact bucket | `off-course-backend-artifacts` (private) |
| Backend hostname | `off-course-api.eu-north-1.elasticbeanstalk.com` |
| Database | MongoDB Atlas, cluster `off-course-dev`, database `off-course-prod` |

זרימת פריסה: GitHub → ZIP → S3 → Elastic Beanstalk → EC2. השרת מתחבר ל-MongoDB Atlas. הפריסה הידנית אינה מופעלת אוטומטית בעקבות Push ל-GitHub.

המפרט הטכני v4.0 סעיף 14 מציע אירוח הלקוח והשרת יחד ב-EC2. התשתית שנבדקה בפועל לשרת מבוססת Elastic Beanstalk; PR #95 מציע S3 ו-CloudFront ללקוח. נדרש אישור צוות לתצורה הכוללת ולעלויות ועדכון המפרט בהתאם להחלטה. אין במסמך זה אישור לשינוי ארכיטקטורה.

## 2. גרסאות וסקריפט פריסה

גרסאות הפרויקט: Node.js `24.22.3`, npm `11.19.1`, עם `engine-strict=true`. הן תואמות למסמך החוזים v4.0.0 במקורות ולדרישות הגרסה בגרסה 4.1.0 המוצעת שב-dev.

פלטפורמת AWS שנבחרה סיפקה Node.js `24.24.0` ו-npm `11.21.3`, ולכן הפריסה הראשונית נכשלה ב-`EBADENGINE`.

- `server/.platform/hooks/prebuild/01-install-node.sh`: מוריד Node.js לנתיב נפרד `/opt/off-course/node`, בודק SHA-256 מול רשימת ה-checksums של Node.js, מתקין npm בגרסה המדויקת, מאמת גרסאות ומריץ `npm ci --omit=dev` בתיקיית ה-staging.
- `server/Procfile`: מפעיל את `src/server.js` באמצעות `/opt/off-course/node/bin/node`.
- אין שינוי בגרסאות הפרויקט, בהתקנת Node.js המובנית של AWS או בלוגיקת השרת.
- יש לשמור על סיומות שורה LF, על נתיבי הקבצים ועל התאמת הגרסאות ל-`package.json` ול-`.nvmrc` בכל עדכון מאושר. הסקריפט הנוכחי מיועד ל-Linux x86_64.

מגבלות: הסקריפט נבדק בפריסה לסביבה הקיימת; לא נבדק על מופע חדש או בעדכון פלטפורמה. הוא מתקין תלויות מתוך hook בעל הרשאות root; יש לסקור הרשאות התקנה וסיכוני lifecycle scripts במסגרת ה-PR. בדיקת checksum מול אותו מקור HTTPS אינה אימות חתימה עצמאי. ה-hook תלוי בזמינות nodejs.org ו-npm registry. עדכוני פלטפורמה מנוהלים אינם מופעלים כרגע; יש לתכנן עדכוני אבטחה ידניים ולבדוק אותם.

## 3. משתני סביבה ואבטחה

| משתנה | מקור / סטטוס |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | מוגדר על ידי Elastic Beanstalk; אומת `8080` |
| `JWT_SECRET` | SSM Parameter Store, SecureString: `/off-course/production/JWT_SECRET` |
| `MONGODB_URI` | SSM Parameter Store, SecureString: `/off-course/production/MONGODB_URI` |
| `CLIENT_URL` | טרם הוגדר; נדרש Origin מדויק של הלקוח לאחר תיאום |

אין להכניס ערכי סודות, URI עם סיסמה, קובצי `.env`, או פרטי התחברות ל-Git, ל-ZIP או ללוגים. אין צורך ב-`MONGODB_TEST_URI` בסביבת Production.

המשתמש הייעודי `off-course-prod-app` מוגבל ל-`readWrite` במסד `off-course-prod` ב-cluster הקיים. מסדי פיתוח ובדיקות נשארים נפרדים לוגית אך חולקים את ה-cluster. הוגדרה כתובת השרת ברשימת הגישה של Atlas. הרשאת `0.0.0.0/0` עדיין קיימת; יש להסירה לאחר תיאום ובדיקת גישת המפתחות. יש לאמת את כתובת היציאה בכל החלפת מופע. ה-cluster המשותף אינו בידוד תשתיתי מלא; גיבויים ועלויות דורשים החלטת צוות.

תפקיד EC2: `aws-elasticbeanstalk-ec2-role`. נוספו `AWSElasticBeanstalkWebTier` והרשאת inline בשם `OffCourseProductionResourceAccess` לקריאת קובצי ה-Bucket ושני הפרמטרים. `PowerUserAccess` עדיין משויך. לא ניתן היה לבדוק שימושים בתפקיד באזורים אחרים עקב SCP של הארגון. נדרש אישור מנהל החשבון לפני הסרתו, אימות הרשאות ההפעלה והפריסה מחדש, וכן אימות גישת Systems Manager אם נדרשת. Least privilege טרם הושלם.

## 4. פריסה ידנית ועדכון גרסאות

יש לבצע עבודה מענף משימה המבוסס על `dev`, לאחר בדיקות ותיאום. יש לאשר שחרור Production עם הצוות לפני פריסה נוספת. להלן התהליך הידני שנבדק, לא הוראה לפרוס כל שינוי מ-dev.

1. בתיקיית `server` במחשב, ודאו `node -v` ו-`npm -v`, והריצו `npm ci` ו-`npm test`. בדיקות DB יש להריץ רק מול מסד הבדיקות הייעודי, לא Production.
2. צרו ZIP חדש בעל שם ייחודי לכל גרסה. דוגמה ב-PowerShell מתוך `server`:

   ```powershell
   $version = "off-course-api-$(git rev-parse --short HEAD)-manual-$(Get-Date -Format yyyyMMddHHmmss)"
   tar -a -cf "../$version.zip" .platform Procfile src package.json package-lock.json .npmrc
   tar -tf "../$version.zip"
   ```

   ודאו שהקבצים בשורש ה-ZIP, לרבות `.platform` ו-`Procfile`, ושאין סודות, `.env`, `node_modules` או קבצים לא נחוצים. אין להכניס את ה-ZIP ל-Git. שם commit אינו מעיד שהקבצים המקומיים נקיים; יש לבדוק `git status` ולתעד כל שינוי מקומי.
3. העלו את ה-ZIP ל-Bucket הפרטי הקיים ב-S3. אין לדרוס גרסה קודמת.
4. ב-CloudShell בחשבון OFF COURSE, הגדירו `VERSION` לשם הקובץ ללא `.zip`, ורשמו את הגרסה:

   ```bash
   VERSION='<version-label>'
   aws elasticbeanstalk create-application-version \
     --application-name off-course-api \
     --version-label "$VERSION" \
     --source-bundle "S3Bucket=off-course-backend-artifacts,S3Key=$VERSION.zip" \
     --region eu-north-1
   ```

5. פרסו לסביבה הקיימת:

   ```bash
   aws elasticbeanstalk update-environment \
     --environment-name off-course-production \
     --version-label "$VERSION" --region eu-north-1
   ```

6. ב-Elastic Beanstalk בדקו Events, מצב `Ready`, גרסת האפליקציה ו-Health. בדקו גם את `/api/health` בפועל, לא רק את סטטוס הסביבה. בסביבת Single Instance מדיניות All at Once עשויה לגרום להשבתה קצרה.

במקרה כשל, בדקו לוגים לפני שינויים. ניתן לפרוס גרסה קודמת ידועה כתקינה דרך Application versions או `update-environment --version-label`. אין להשתמש ב-`off-course-api-f30295a` כגרסת rollback תקינה: פריסתה נכשלה. חזרה לגרסת אפליקציה אינה משחזרת נתוני DB או תצורה. נדרש תרגול rollback מבוקר לאחר אישור.

## 5. Health, לוגים ותקלות

בדיקת HTTP זמנית, ללא מידע רגיש:

```bash
curl -fsS http://off-course-api.eu-north-1.elasticbeanstalk.com/api/health
```

תוצאה שאומתה: HTTP 200 עם `{"status":"ok","message":"Off Course server is running"}`. נתיב זה אינו מבצע בדיקת DB חיה. אין לבצע הרשמה, התחברות או שליחת סודות דרך HTTP; נדרש HTTPS.

ב-Elastic Beanstalk → Logs → Request logs → Last 100 lines (או Full logs לפי הצורך):

- `/var/log/eb-hooks.log`: התקנת runtime ותלויות.
- `/var/log/eb-engine.log`: תהליך הפריסה ושגיאות.
- `/var/log/web.stdout.log`: עליית האפליקציה וחיבור למסד.
- `/var/log/nginx/access.log` ו-`error.log`: תעבורה ושגיאות proxy.

אין לפרסם לוגים גולמיים עם סודות או מידע אישי. אזהרת ברירת המחדל של Node.js בפלטפורמה עדיין הופיעה בפריסה המוצלחת; יש לאמת בנפרד את תהליך `web.service` הפעיל. באמצעות Systems Manager Run Command ניתן לבדוק את `MainPID`, הנתיב `/proc/<pid>/exe` ואת גרסת הקובץ הפעיל, ללא קריאת משתני סביבה.

## 6. תוצאות שאומתו (30.12.2026)

| בדיקה | תוצאה |
| --- | --- |
| בסיס קוד לפריסה | `a475129` מ-dev, בתוספת שני קובצי פריסה מקומיים |
| Application version | `off-course-api-a475129-runtime` |
| בדיקות שרת מקומיות (`npm test`) | 163 עברו, 0 נכשלו, 0 דולגו |
| פריסה | הצליחה; Health OK |
| Hook | `OFF COURSE dependencies installed successfully` |
| runtime בפועל | `/opt/off-course/node/bin/node`, `v24.22.3` |
| npm | `11.19.1` |
| MongoDB | `MongoDB connected successfully` |
| Collections | `users`, `gameprogresses` ב-`off-course-prod` |
| HTTP Health | 200 |
| `npm audit --omit=dev` | חולשת Mongoose ברמת Moderate, GHSA-5cx5-32j5-vrmm; טיפול ממוקד לאחר תיאום |

לא אומתו: בדיקות DB מלאות, שמירת נתונים דרך ה-API ב-Production, הרשאות לאחר הסרת `PowerUserAccess`, מעבר למופע חדש, HTTPS, חיבור הלקוח, בידוד משתמשים ב-Production או CI/CD אוטומטי.

## 7. השלמות ותיאום צוות

- C09 #26: להשלים least privilege, הגבלת גישה למונגו, תיאום שירותים ועלויות, תיעוד, Code Review, בדיקות ואינטגרציה. אין לסגור את ה-Issue עד עמידה בתנאי הקבלה.
- PR #95 (ציפי): ה-Workflow המוצע פורס מ-main בלבד לאחר בדיקות ו-`DEPLOY_ENABLED=true`; טרם הופעל. ה-ZIP חייב לכלול `.platform` ו-`Procfile`. יש לתאם OIDC והרשאות פריסה ייעודיות, אימות Health לאחר פריסה וגרסאות Node/npm. משתני השרת הידועים: `AWS_REGION=eu-north-1`, `EB_APPLICATION=off-course-api`, `EB_ENVIRONMENT=off-course-production`, `EB_ARTIFACT_BUCKET=off-course-backend-artifacts`. `AWS_ROLE_ARN` ופרטי הלקוח יוגדרו במסגרת התיאום. אין להפעיל פריסה אוטומטית טרם אישור.
- E09 #33 (מיכל): פריסת הלקוח, קביעת כתובת ציבורית ו-HTTPS. הלקוח הקיים משתמש ב-`/api` וב-`credentials: same-origin`; Vite proxy מקומי אינו פתרון Production. יש לתאם ניתוב `/api/*` לשרת, שמירת Cookies, CORS/CSRF עם `CLIENT_URL` מדויק, והצפנת החיבור. אם בוחרים CloudFront, יש לוודא שאין caching של תגובות API רגישות. אין לשנות חוזי Auth עצמאית.
- C08 #16 (יעל) ותיאום עם מפתחת ההזדהות: אימות הרשמה, התחברות, שמירה ושליפה, התקדמות לפי החוזה ובידוד משתמשים לאחר HTTPS. ה-Issue C08 עדיין פתוח בעת הבדיקה.
- טיפול ממוקד בחולשת Mongoose לפני שחרור: `npm audit fix` לא הורץ; יש לתאם עדכון לגרסה מתוקנת, לבדוק diff ולהריץ בדיקות רלוונטיות.

מקורות: [C09 #26](https://github.com/Off-Course-Game/off-course/issues/26), [E09 #33](https://github.com/Off-Course-Game/off-course/issues/33), [C08 #16](https://github.com/Off-Course-Game/off-course/issues/16), [PR #95](https://github.com/Off-Course-Game/off-course/pull/95), `docs/technical-specification.md` סעיף 14, `docs/integration-contracts.md`, פלט הבדיקות והלוגים שנבדקו ב-30.12.2026.
