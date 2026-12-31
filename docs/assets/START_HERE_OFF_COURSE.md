# Off Course – מדריך עבודה עם ספריית הנכסים הגרפיים

מטרת הספרייה היא לאפשר לכל חברות הצוות לפתח את שלבי המשחק באמצעות נכסים משותפים, תוך שמירה על עיצוב אחיד, נתיבי קבצים נכונים ותנאי הרישיונות.

## 1. מה יש בתיקייה?

- `01-Terrain` עד `10-Sounds` – תיקיות הנכסים לפי קטגוריה (חלקן עשויות להיות ריקות).
- `ASSET_CATALOG.json` – קטלוג מפורט של שמות הקבצים, הנתיבים, המידות, נתוני אנימציה ותיעוד רישיונות.
- `ASSET_CATALOG_SUMMARY.md` – סיכום חבילות הנכסים והתאמתן המשוערת לשלבים.
- `ASSET_LICENSES.md` – תיעוד מקורות ורישיונות.
- `ASSET_CREDITS.md` – תיעוד הקרדיטים ליוצרים.
- `LICENSE_INFO.txt` בתוך כל חבילה – תיעוד הרישיון המקומי. יש לשמור גם הודעות רישיון מקוריות של היוצרים.

מספר הקבצים והחבילות העדכני מופיע ב-ASSET_CATALOG_SUMMARY.md. הסטטוס REVIEW_LOCAL_FILE_SCOPE אומר שנמצא תיעוד רישיון, אך עדיין יש לוודא שהקובץ אכן שייך לחבילת המקור. הקטלוג אינו התמונות עצמן ואינו אישור רישוי אוטומטי.

## 2. איך מתחילים לעבוד?

1. מורידים מהדרייב את ארבעת קובצי הקטלוג, הרישיונות והקרדיטים שמופיעים למעלה ומצרפים אותם לשיחה חדשה בצ'אט.
2. מצרפים את תיאור השלב הרלוונטי מתוך האפיון העדכני ואת חוזה האינטגרציה העדכני מ-`docs/integration-contracts.md`. אם כבר יש קוד משותף, מצרפים את מבנה הפרויקט וממשקי המשחק הרלוונטיים.
3. מעתיקים את הפרומפט באנגלית מסעיף 4, ממלאים את פרטי השלב בסופו ושולחים לצ'אט.
4. הצ'אט אמור להחזיר תחילה רשימה מדויקת של הקבצים או התיקיות הנדרשים, עם נתיבים יחסיים. מורידים אותם מהדרייב, כולל הרישיונות והקבצים הנלווים הדרושים, ומצרפים לצ'אט (אפשר ב-ZIP לאחר חילוץ החבילות המקוריות). אין צורך לצרף את כל הספרייה.
5. מבקשים מהצ'אט להמשיך למימוש לאחר שווידא שהקבצים בפועל נגישים לו. מריצים את המימוש מקומית, בודקים את התוצאה ומבקשים תיקונים לפי הצורך.
6. משלבים בפרויקט המשותף רק קוד ונכסים שבשימוש בפועל, יחד עם הרישיונות והקרדיטים המתאימים. לא מעלים את כל הספרייה, ZIP מקוריים, קובצי מקור גרפיים שאינם נחוצים או אבטיפוסים ישנים עם נכסים מוחרגים ל-GitHub.

## 3. כללים משותפים

- משחק Web בסגנון 2.5D, גרפיקה stylized ולא Pixel Art. העולם ממלא את אזור המשחק ללא שוליים ריקים בלתי מכוונים, והדמות והאלמנטים החשובים ברורים וקריאים.
- משתמשים באותה פיראטית ראשית (Vinish Pirate Swordswoman) בכל שלב שבו היא מוצגת, ובאנימציות Idle, Walk ו-Run לפי הצורך, ובמערכת התנועה המשותפת A04 בשלבים 1, 2, 4 ו-5.
- כל מפתחת קובעת את קנה המידה, ה-Zoom והמצלמה בהתאם לשלב שלה, תוך שמירה על פרופורציות, קריאות ויחס הממדים המקורי.
- משתמשים ב-PNG (שקוף לדמויות וחפצים) וב-JSON תואם לאטלסים/מפות לפי הצורך; שומרים על שמות מקוריים, נתיבים מדויקים ומפתחות טעינה ברורים וייחודיים.
- בסצנות שבהן זה רלוונטי, נקודת העיגון היא נקודת המגע עם הקרקע; סדר העומק לפי מיקום בעולם, בהתאמה למימוש A04 ולמפה. אין לשנות ממשקים משותפים בלי תיאום.
- תנועה באמצעות החיצים; רווח ואותיות לפעולות נוספות בהתאם לאפיון השלב. שומרים על ממשקים משותפים לצוות.
- React בצד הלקוח ו-Phaser למשחק; Tiled כשמתאים למבנה השלב. אין להחליף את הארכיטקטורה המשותפת או להוסיף תלויות בלי תיאום.
- לא משתמשים בחבילות Coast & Harbour או Animated Thief, גם לא בעותקים מעובדים שלהן. לא מוסיפים נכסים חיצוניים בלי אישור הצוות ובדיקת רישיון.
- כל דמויות Vinish (CC BY 4.0) והמערה (CC BY 3.0) דורשות קרדיט אם נעשה בהן שימוש, כולל המקור, הרישיון וציון שינויים. בדמויות שעברו המרה יש לציין את ההמרה מ-3D ל-2D. יש לשמור הודעות מקוריות ולהציג קרדיטים נגישים במשחק.
- אם מוסיפים נכס חדש, מתאמים עם הצוות, מתעדים את הרישיון, מעדכנים את קובצי הרישיונות והקרדיטים ומריצים מחדש את מחולל הקטלוג. לא עורכים את שני קובצי הקטלוג ידנית.

## 4. הפרומפט האחיד – להעתיק לצ'אט

---

You are a senior 2D/2.5D browser game developer and level designer working on Off Course, a team-developed pirate adventure game. Help me design and implement one playable mission using our existing shared asset library and project architecture.

### 1. Inspect the specification and asset catalog first

Read the mission specification, current integration contracts (docs/integration-contracts.md), existing code and the attached files: ASSET_CATALOG.json, ASSET_CATALOG_SUMMARY.md, ASSET_LICENSES.md, and ASSET_CREDITS.md.

Use the catalog to identify suitable existing assets. Its package descriptions and suggested missions are hints, not verified visual descriptions. Use exact case-sensitive filenames and relative paths; never invent assets. Do not assume a Drive link or catalog entry gives you access to the actual image.

Before implementation, return a concise asset request with exact relative paths (or specific folders when several related files are needed), purpose, required license notices, and any necessary companion files such as atlas JSON or Tiled tileset definitions. Separate essential assets from optional ones. Ask me to attach only the necessary missing files, then stop until they are provided. If all required assets are already accessible, proceed to implementation without an unnecessary request.

### 2. Licensing and provenance

- Use only supplied assets whose provenance and documented license scope have been confirmed. Accepted licenses are CC0, CC BY 3.0 and CC BY 4.0; any other license requires explicit team approval before use.
- Never use BLOCKED assets, Coast & Harbour, Animated Thief, or derivatives of those excluded packs, including assets copied from older prototypes.
- REVIEW_LOCAL_FILE_SCOPE is not a clearance. Check that the selected files belong to the documented source package, preserve original notices, and flag conflicting or missing information. If you cannot verify scope, ask for evidence or leave the asset unused.
- Do not download new assets, use external asset URLs at runtime, or generate substitute artwork without explicit permission. If a required asset is missing, report the gap and use a clearly labeled simple procedural placeholder only when needed to keep the prototype functional.
- For used assets, record exact paths, creators, source URLs, license URLs, and modifications. Preserve required attributions in repository documentation and accessible in-game credits. Every used Vinish pirate requires CC BY 4.0 attribution and disclosure of actual modifications, including 3D-to-2D rendering when performed; the Clint Bellanger Cave Tileset requires CC BY 3.0 attribution if used.

### 3. Visual and gameplay requirements

- Create a coherent stylized 2.5D pirate world using actual supplied assets; no pixel-art conversion and no concept-art-only output.
- Fill the available game viewport with the environment, avoid unintended empty margins, and keep characters and interactive objects clearly readable. Preserve image aspect ratios. Each developer chooses scale, camera and zoom for her mission while maintaining coherent proportions and readability.
- Use the shared Pirate Swordswoman and her supplied Idle/Walk/Run sprite sheets and JSON atlases wherever the protagonist is visible. Use matching PNG/JSON pairs, suitable pivots, and direction-aware animations. Use supplied NPC sprites where needed. Do not require additional 3D model conversion without coordination.
- Adapt the camera to the mission: rear-chase-inspired view for mission 1, ship interior for mission 2, ship steering view for mission 3, stealth camp for mission 4, and explorable treasure cave for mission 5. Use a feasible 2D/2.5D approximation where the existing sprites do not support true 3D perspective. Follow the current mission specification over these general examples.
- Use arrow keys for movement and Space/letter keys for actions as specified. Include collision, depth sorting, interaction feedback, clear objectives and win/fail conditions appropriate to the mission. Do not add a universal health system or extra mechanics unless specified.

### 4. Technical implementation

- Use JavaScript, the shared React client and Phaser game architecture. Use Tiled-compatible maps where appropriate; do not force Tiled on missions better suited to procedural layout. Preserve existing scene interfaces, paths, dependencies and state/progression contracts.
- Keep mission code modular and easy to integrate. Avoid unrelated backend changes, extra libraries, or changes to shared systems without team approval. If shared interfaces are not yet available, state assumptions and isolate temporary adapters.
- Load assets with exact paths and verify PNG/atlas/map references. Preserve original filenames and relative dependencies, use clear unique asset keys, explicit scale and camera configuration, and do not ship unused high-resolution alternatives or archives. Ensure that the map and collision geometry align. Where applicable use ground-contact anchors and world-position depth sorting compatible with A04. Reuse A04 in levels 1, 2, 4 and 5; level 3 uses its own ship navigation.
- Build a playable implementation rather than just a mockup. Keep scope appropriate to the course project and prioritize a working core loop.

### 5. Deliverables after assets are supplied

Return the actual source files, the map data/Tiled JSON if applicable, setup and run instructions, a list of assets used with their exact paths, required attribution text, and integration notes. Include a test checklist for movement, animation, interaction, collision, camera, and mission completion/failure. Report missing assets, assumptions, limitations, and changes to shared code explicitly. Provide a screenshot of the actual running game only if you can run it; never present generated artwork as a verified gameplay screenshot or claim tests were run if they were not.

### 6. My mission details (fill in before sending)

- Mission number and name: [fill in]
- Environment and visual atmosphere: [fill in]
- Player objective: [fill in]
- Gameplay loop and mechanics: [fill in]
- Controls and interactions: [fill in]
- Win and fail conditions: [fill in]
- Camera/viewpoint: [fill in]
- Existing code, interfaces and constraints: [attach or describe if available]
- Specific requirements from our current specification: [paste relevant section here]

Begin with the asset-selection step. Do not invent missing mission requirements; flag them and make only clearly stated, minimal assumptions when needed.

---
