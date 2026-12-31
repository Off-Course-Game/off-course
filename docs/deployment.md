# OFF COURSE — Backend Deployment (C09 / #26)

תאריך אימות: 31.12.2026. סביבת Production פעילה; פריסת השרת, עדכון התצורה, HTTPS וחיבור הלקוח אומתו. בדיקות שימוש באתר עברו לפי דיווח המפתחת. תנאי סגירת המשימה ושחרור ציבורי מפורטים בסעיף 7; תוצאות ההשלמות יתועדו ב-Issue #26.

## 1. תשתית ותחום אחריות

| רכיב | ערך |
| --- | --- |
| AWS Region | `eu-north-1` (Stockholm) |
| Elastic Beanstalk Application | `off-course-api` |
| Environment | `off-course-production` |
| Platform | Node.js 24 on Amazon Linux 2023, v6.12.9 (x86_64, Single Instance) |
| Artifact bucket | `off-course-backend-artifacts` (private) |
| Backend hostname | `off-course-api.eu-north-1.elasticbeanstalk.com` |
| API URL | `https://api.off-course.gleeze.com` |
| Public site | `https://www.off-course.gleeze.com` |
| Client bucket | `off-course-game-client-prod` |
| CloudFront distribution | `E2TRG61O7HZYGA` |
| Database | MongoDB Atlas, cluster `off-course-dev`, database `off-course-prod` |

פריסת שרת: GitHub → ZIP → S3 → Elastic Beanstalk → EC2. פריסת לקוח: S3 → CloudFront. בקשות הלקוח ל-`/api/*` עוברות דרך CloudFront ל-Nginx בשרת באמצעות HTTPS, וממנו ל-Express ול-MongoDB Atlas. React מנהל את התקשורת עם השרת; Phaser אינו פונה לשרת ישירות. פריסת השרת ידנית; Push ל-GitHub אינו פורס אותו.

המפרט הטכני v4.0 סעיף 14 מציע אירוח הלקוח והשרת יחד ב-EC2. הפתרון שנבדק בפועל הוא Elastic Beanstalk לשרת ו-S3/CloudFront ללקוח. נדרש אישור צוות לשירותים, לעלויות ולתיעוד הארכיטקטורה במפרט. מסמך זה אינו מחליף אישור כזה.

## 2. גרסאות וסקריפטי פריסה

גרסאות הפרויקט: Node.js `24.22.3`, npm `11.19.1`, עם `engine-strict=true`. הדרישות תואמות למסמך החוזים 4.0.0 שבמקורות ולגרסה 4.1.0 המוצעת ב-dev; אין כאן שינוי חוזה או אישור לגרסה המוצעת. כותרת גרסת 4.0.0 שבמקורות מציינת כי היא ממתינה ל-Code Review ולמיזוג; כותרת 4.1.0 מציינת כי הנוסח המשולב ממתין לאישור.

ברירת המחדל של פלטפורמת AWS שנבחרה הייתה Node.js `24.24.0` ו-npm `11.21.3`. הפריסה הראשונית ועדכון משתני סביבה נכשלו ב-`EBADENGINE`. נוסף פתרון לשני מסלולי העדכון:

| קובץ (יחסית ל-`server/`) | תפקיד |
| --- | --- |
| `.platform/hooks/prebuild/01-install-node.sh` | התקנת Node.js ו-npm בגרסאות הפרויקט, אימות checksum וגרסאות, והתקנת תלויות Production ב-staging |
| `.platform/confighooks/prebuild/01-install-node.sh` | הפעלת אותו סקריפט גם בעדכון תצורה |
| `.platform/hooks/postdeploy/02-configure-https.sh` | הגדרת HTTPS, תעודה לפי הצורך, reload ל-Nginx, חידוש אוטומטי ובדיקת Health מקומית |
| `.platform/confighooks/postdeploy/02-configure-https.sh` | הפעלת סקריפט HTTPS גם בעדכון תצורה |
| `.platform/nginx/conf.d/elasticbeanstalk/99-off-course-acme.conf` | נתיב אימות ACME |
| `.platform/nginx/conf.d/elasticbeanstalk/98-off-course-http-policy.conf` | חסימת נתיבי API ב-HTTP, למעט Health מוגבל |
| `.platform/off-course/https.conf` | תבנית Nginx ל-HTTPS; נטענת לאחר שקיימת תעודה |
| `.platform/.gitattributes` | שמירת סיומות LF לסקריפטים ולקובצי תצורה |
| `Procfile` | הפעלת `src/server.js` באמצעות `/opt/off-course/node/bin/node` |

תקלה נוספת בעדכון תצורה (`pipefail^M`) נבעה מסיומות CRLF בסקריפט שנקרא מתוך hook אחר. התיקון כולל כללי Git ל-LF ואריזת ZIP עם סיומות LF מאומתות. אין לבטל `engine-strict` או לשנות גרסאות ללא אישור הצוות. יש לבדוק את הקבצים בתוך ה-ZIP עצמו, ולא רק את העותק המקומי.

מגבלות: Linux x86_64 בלבד; תלות ב-nodejs.org וב-npm registry. התקנת תלויות מתוך hook בעל הרשאות root מחייבת סקירת סיכוני lifecycle scripts. checksum מאותו מקור HTTPS אינו אימות חתימה עצמאי. לא אומתו החלפת מופע, עדכון פלטפורמה או הקמה מלאה מאפס. עדכוני פלטפורמה מנוהלים אינם מופעלים; יש לתכנן עדכונים ידניים מבוקרים.

## 3. משתני סביבה, HTTPS ואבטחה

| משתנה | מקור / ערך |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Elastic Beanstalk; אומת `8080` |
| `JWT_SECRET` | SSM SecureString: `/off-course/production/JWT_SECRET` |
| `MONGODB_URI` | SSM SecureString: `/off-course/production/MONGODB_URI` |
| `CLIENT_URL` | `https://www.off-course.gleeze.com` |
| `TLS_CERT_EMAIL` | כתובת המייל של חשבון הפרויקט, מוגדרת בסביבה לצורך הנפקת תעודה |

אין לשמור ערכי סודות, URI עם סיסמה, מפתחות או קובצי `.env` ב-Git, ב-ZIP או בלוגים. אין צורך ב-`MONGODB_TEST_URI` ב-Production.

### HTTPS ו-CloudFront

- תעודת Let's Encrypt עבור `api.off-course.gleeze.com`, מנוהלת באמצעות Certbot. התעודה שהונפקה ב-31.12.2026 תקפה עד 31.03.2027. נתיבי התעודה והמפתח ב-`/etc/letsencrypt/live/api.off-course.gleeze.com/`; המפתח נשאר בשרת בלבד.
- `certbot-renew.timer` פעיל, ו-deploy hook בודק `nginx -t` ומבצע reload. בדיקת חידוש מדומה עם `certbot renew --dry-run --run-deploy-hooks --no-random-sleep-on-renew` הצליחה במופע הנוכחי.
- פורט 443 מיועד ל-HTTPS; פורט 80 נשאר פתוח עבור ACME ו-Health, עם חסימת נתיבי API רגישים. בדיקת HTTP ל-`/api/auth/me` החזירה 403 מ-Nginx.
- CloudFront: behavior של `/api/*`, ‏HTTPS-only בשני הכיוונים, `CachingDisabled`, ‏`AllViewerExceptHostHeader`, וכל שיטות HTTP הנדרשות. מדיניות זו מאפשרת העברת Cookies וכותרות CORS/CSRF. כתובת הלקוח המאושרת אומתה בתגובת CORS.
- החוזים הקיימים ל-Auth נשמרים: JWT ב-HttpOnly Cookie, ‏Secure ב-Production, ולידציית CSRF והרשאות בשרת. אין שינוי בלוגיקת המשחק או בחוזי API.

### הרשאות AWS

תפקיד EC2: `aws-elasticbeanstalk-ec2-role`.

- `AWSElasticBeanstalkWebTier` — מדיניות AWS להפעלת סביבת Web Tier.
- `OffCourseProductionResourceAccess` — הרשאת inline לקריאת קובצי ה-Bucket הייעודי ושני פרמטרי Production.
- `OffCourseSSMAccess` — הרשאת inline המבוססת על `AmazonSSMManagedInstanceCore` ללא פעולות `ssm:GetParameter` ו-`ssm:GetParameters` הרחבות.
- `PowerUserAccess` הוסרה. לאחר ההסרה אומתו SSM, ‏Nginx, ‏Certbot timer ו-Health דרך CloudFront. יש לאמת גם קריאת פרמטרים ופריסה מלאה לאחר שינוי ההרשאות. בשל SCP לא אומת שימוש בתפקיד בכל אזורי AWS.

### MongoDB Atlas

- `off-course-prod-app`: הרשאת `readWrite` למסד `off-course-prod` בלבד.
- `off-course-dev-app`: הרשאת `readWriteAnyDatabase` הוסרה; הרשאות `readWrite` נשמרו עבור `off-course-dev` ו-`off_course_test` בלבד, לפי עדכון המפתחת.
- כתובת השרת `56.228.168.141/32` הוגדרה ב-IP Access List. יש לשמר אותה, ולאמת את כתובת היציאה בכל החלפת מופע.
- מדיניות היעד: רק כתובות השרת והמפתחות המורשות ברשימת הגישה; אין להשאיר `0.0.0.0/0`. כתובות הצוות נאספו לצורך השלמת ההגדרה. להסרת ההרשאה הכללית יש לוודא שכל הכתובות הנדרשות במצב Active, להסיר אותה, ולבדוק מחדש חיבור של הצוות ושל השרת. אישור ביצוע ותוצאות יירשמו ב-Issue #26. אין להכניס כתובות IP אישיות של המפתחות למסמך שב-Git.
- מסדי הנתונים מופרדים לוגית אך חולקים Cluster; אין בידוד תשתיתי מלא. גיבויים ועלויות דורשים החלטת צוות.

## 4. פריסה ידנית ועדכון גרסאות

עובדים בענף משימה מ-dev, לפי נוהל GitHub. נדרש אישור הצוות לפני פריסה ל-Production; לא פורסים כל שינוי ב-dev אוטומטית.

1. בתיקיית `server` במחשב: `node -v`, `npm -v`, `npm ci`, `npm test`. בדיקות DB רק מול מסד הבדיקות, לא Production.
2. לאחר Commit ובדיקת `git status`, יוצרים ZIP מהקוד השמור ב-Git, מתוך שורש המאגר (PowerShell):

   ```powershell
   $version = "off-course-api-$(git rev-parse --short HEAD)-$(Get-Date -Format yyyyMMddHHmmss)"
   git -c core.autocrlf=false -c core.eol=lf archive --format=zip --output="$version.zip" HEAD:server .platform Procfile src package.json package-lock.json .npmrc
   tar -tf "$version.zip"
   ```

   יש לוודא שהקבצים בשורש ה-ZIP, שכל קובצי `.platform` כלולים ושאין `.env`, סודות, `node_modules` או קבצים לא נחוצים. אין להכניס ZIP ל-Git. לאריזה מה-Commit יש יתרון: שינויים מקומיים שלא נשמרו אינם נכנסים לחבילה.
3. בדיקת LF בחבילת הפריסה (PowerShell):

   ```powershell
   Add-Type -AssemblyName System.IO.Compression.FileSystem
   $zip = [System.IO.Compression.ZipFile]::OpenRead((Join-Path (Get-Location) "$version.zip"))
   try {
       foreach ($entry in $zip.Entries) {
           if ($entry.FullName -match '\.(sh|conf)$') {
               $reader = [System.IO.StreamReader]::new($entry.Open())
               try { $content = $reader.ReadToEnd() } finally { $reader.Dispose() }
               if ($content.Contains("`r")) { throw "Invalid CRLF: $($entry.FullName)" }
               Write-Host "LF OK: $($entry.FullName)"
           }
       }
   } finally { $zip.Dispose() }
   ```

4. העלו את הקובץ ל-CloudShell באזור Stockholm. הגדירו `VERSION` לשם ה-ZIP ללא הסיומת, והעלו ל-S3 בלי לדרוס גרסאות קודמות:

   ```bash
   VERSION='<version-label>'
   aws s3 cp "$VERSION.zip" "s3://off-course-backend-artifacts/$VERSION.zip" --region eu-north-1
   aws elasticbeanstalk create-application-version \
     --application-name off-course-api \
     --version-label "$VERSION" \
     --source-bundle "S3Bucket=off-course-backend-artifacts,S3Key=$VERSION.zip" \
     --region eu-north-1
   ```

5. לאחר אישור ותיאום שאין פריסה מקבילה:

   ```bash
   aws elasticbeanstalk update-environment \
     --environment-name off-course-production \
     --version-label "$VERSION" --region eu-north-1
   aws elasticbeanstalk wait environment-updated \
     --environment-names off-course-production --region eu-north-1
   aws elasticbeanstalk describe-environments \
     --environment-names off-course-production --region eu-north-1 \
     --query 'Environments[0].{Status:Status,Health:Health,HealthStatus:HealthStatus,Version:VersionLabel}'
   ```

6. בדקו גרסה נכונה, `Ready`, ‏`Green`, ‏`Ok` ו-Health בפועל (סעיף 5). בדקו גם Events. Single Instance עלול לסבול מהשבתה קצרה בזמן הפריסה. עדכוני תצורה מתבצעים באמצעות `update-environment --option-settings` לאחר תיאום, ללא חשיפת סודות, עם אותן בדיקות לאחר העדכון.

במקרה כשל: בדקו לוגים לפני שינוי נוסף. גרסה שנפרסה בהצלחה ב-31.12.2026: `off-course-api-81a4cf2-config-fix`. אפשר לשקול אותה ל-rollback של גרסה עתידית לאחר בדיקת תאימות התצורה והנתונים; אין להשתמש ב-`off-course-api-f30295a` שנכשלה. חזרה לגרסת אפליקציה אינה משחזרת נתוני DB או תצורת סביבה. תרגול rollback והקמת מופע חדש טרם אומתו.

## 5. Health, לוגים ותקלות

```bash
curl -i --max-time 15 -H 'Origin: https://www.off-course.gleeze.com' \
  https://api.off-course.gleeze.com/api/health
curl -i --max-time 15 https://www.off-course.gleeze.com/api/health
curl -i --max-time 15 http://api.off-course.gleeze.com/api/auth/me
```

מצופה: 200 בשתי בדיקות HTTPS, ‏JSON עם `status: ok`, ובבדיקה הראשונה גם `Access-Control-Allow-Origin` עם כתובת האתר ו-`Access-Control-Allow-Credentials: true`. בבדיקה השלישית מצופה 403 מ-Nginx. אין לשלוח פרטי משתמש או סיסמה ב-HTTP. Health אינו בדיקת DB חיה.

ב-Elastic Beanstalk → Logs → Request logs → Last 100 lines (או Full logs לפי הצורך):

- `/var/log/eb-hooks.log`: runtime ותלויות, פלט Hooks.
- `/var/log/eb-engine.log`: תהליך הפריסה, `app-deploy`, ‏`config-deploy` ושגיאות.
- `/var/log/web.stdout.log`: עליית השרת וחיבור למסד.
- `/var/log/nginx/access.log`, ‏`error.log`: תעבורה ושגיאות proxy.

באמצעות SSM Run Command ניתן לבדוק `systemctl is-active nginx`, ‏`systemctl is-active certbot-renew.timer`, ‏`MainPID` ונתיב ה-runtime של `web.service` ללא קריאת משתני סביבה. אין לפרסם לוגים עם סודות או מידע אישי.

תקלות מוכרות: `EBADENGINE` — בדיקת גרסאות והפעלת Hook מתאים; `pipefail^M` — אימות LF בתוך ה-ZIP; ‏Ready/Red — בדיקת Events ולוגים של העדכון האחרון, ולא הסתמכות על תשובת Health ישנה בלבד.

## 6. תוצאות שאומתו (30–31.12.2026)

| בדיקה | תוצאה |
| --- | --- |
| גרסת אפליקציה שנפרסה | `off-course-api-81a4cf2-config-fix` |
| ענף תיקון | `fix/26-deployment-configuration`; Commits `1ac386f`, `81a4cf2` |
| בדיקות שרת מקומיות | 163 עברו, 0 נכשלו, 0 דולגו |
| תחביר Bash | 4 סקריפטים עברו |
| LF בתוך ZIP מתוקן | 7 קובצי `.sh` ו-`.conf` עברו |
| פריסת קוד ועדכון תצורה | הצליחו; Ready / Green / Ok |
| runtime בפריסה הראשונית | `/opt/off-course/node/bin/node`, Node.js `24.22.3`, npm `11.19.1` |
| חיבור למסד בפריסה הראשונית | `MongoDB connected successfully`; `users`, `gameprogresses` ב-`off-course-prod` |
| HTTPS ישיר ו-CORS | 200, Origin תקין ו-Credentials true |
| HTTPS דרך CloudFront | HTTP/2 200 |
| HTTP לנתיב Auth | 403 מ-Nginx |
| חידוש תעודה מדומה | עבר במופע הקיים |
| הסרת PowerUserAccess | SSM הצליח, Nginx ו-Certbot פעילים, CloudFront Health 200 |
| הרשמה, התחברות, התנתקות ושמירת/שחזור התקדמות באתר | עברו ידנית לפי דיווח המפתחת |
| `npm audit --omit=dev` | חולשת Mongoose ברמת Moderate, GHSA-5cx5-32j5-vrmm; טרם טופלה |

בדיקות שימוש ידניות אינן מחליפות בדיקות DB מלאות, בדיקת בידוד בין חשבונות או בדיקות עומס. דווחה טעינה ראשונית איטית, שהשתפרה בטעינות חוזרות; הסיבה טרם נמדדה.

## 7. השלמות ותיאום צוות

תנאי סגירת C09 #26: השלמת בדיקות האבטחה שלהלן, אישור השירותים והעלויות בידי הצוות, Code Review של מפתחת נוספת ומיזוג ל-dev. את האימותים הנוספים ניתן לתעד ישירות ב-Issue #26 וב-PR, ללא שינוי נוסף במסמך זה כל עוד התצורה והנהלים המתוארים כאן לא משתנים.

- Atlas: לאמת הוספת כתובות הצוות, הסרת `0.0.0.0/0`, וחיבור הפיתוח והשרת לאחר ההסרה.
- לטפל בחולשת Mongoose לפני שחרור ציבורי, בתיאום ובבדיקות; לא להריץ `npm audit fix` באופן בלתי מבוקר.
- לאמת פריסה מלאה ללא `PowerUserAccess` וקריאת הפרמטרים המוגנים. החלפת מופע, התאוששות תעודה, כתובת IP ו-rollback דורשים אימות מבוקר; אין להציג אותם כמוכחים עד שייבדקו.
- PR #95 (ציפי): מוזג ל-dev. ה-Workflow העדכני `.github/workflows/deploy.yml` פורס את הלקוח בלבד מ-main לאחר בדיקות ובתנאי `DEPLOY_ENABLED=true`. הוא משתמש ב-AWS credentials מתוך secrets של GitHub ובמשתני `AWS_REGION`, `CLIENT_BUCKET`, `CLOUDFRONT_ID`, `SITE_URL`. יש לתאם הרשאות מינימליות, ניהול מפתחות/חלופת OIDC ואימות הפעלה בפועל; אין להפעיל ללא אישור. פריסת שרת אוטומטית אינה חלק מה-Workflow הנוכחי.
- E09 #33 (מיכל): חיבור דרך CloudFront אומת, לרבות מדיניות API. תיאום שחרור הלקוח, בדיקות ניווט ורענון מסכים וטיפול בשגיאות נשארים במסגרת המשימה שלה.
- C08 #16 (יעל): ה-Issue סגור לפי בדיקת GitHub; בדיקות השימוש הידניות ב-Production תועדו לעיל. בדיקת בידוד חשבונות ומכלול בדיקות DB לא אומתו כאן.
- המשך מדידת ביצועים לפי הצורך, ללא הנחה שגודל האסאטים הוא הגורם היחיד לטעינה האיטית.

מקורות: [C09 #26](https://github.com/Off-Course-Game/off-course/issues/26), [E09 #33](https://github.com/Off-Course-Game/off-course/issues/33), [C08 #16](https://github.com/Off-Course-Game/off-course/issues/16), [PR #95](https://github.com/Off-Course-Game/off-course/pull/95), `docs/technical-specification.md` סעיף 14, `docs/integration-contracts.md`, נוהל GitHub, פלטי הבדיקות והלוגים מ-30–31.12.2026 ודיווח המפתחת על בדיקות האתר.
