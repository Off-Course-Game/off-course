
# OFF COURSE - Shared UI Components

Reusable React UI components for OFF COURSE.

All components use local CSS Modules and shared graphical
assets. Components do not manage navigation, authentication,
API requests or game state.

## Button

Location:
`client/src/components/ui/Button.jsx`

Styles:
`client/src/components/ui/Button.module.css`

Tests:
`client/src/components/ui/Button.test.jsx`

### Import

From a component inside `client/src/pages/`:

```jsx
import Button from '../components/ui/Button';
```

Adjust the relative import path according to your file location.

### Props

| Prop | Default | Description |
|---|---|---|
| children | - | Button content |
| variant | parchment | Visual variant |
| size | medium | Button size |
| icon | null | Optional React element |
| disabled | false | Disables interaction |
| loading | false | Displays spinner and disables interaction |
| type | button | Native HTML button type |
| onClick | - | Click handler |
| className | '' | Additional local CSS class |

Additional HTML attributes, including accessibility attributes,
are forwarded to the native button.

### Variants

- parchment
- teal
- navy
- charcoal
- gold
- burgundy

### Sizes

- small
- medium
- large

Button proportions are preserved when available width decreases.
Choose an appropriate size for longer labels.

### Basic usage

```jsx
<Button onClick={handleStart}>
  Start Mission
</Button>
```

### Custom variant and size

```jsx
<Button variant="teal" size="large" onClick={handleBack}>
  Return to Menu
</Button>
```

### Button with icon

```jsx
<Button
  variant="parchment"
  icon={
    <img
      src="/assets/ui/icons/icon-register-teal.png"
      alt=""
    />
  }
  onClick={handleRegister}
>
  Register
</Button>
```

### Disabled button

```jsx
<Button disabled={!canContinue}>
  Next Level
</Button>
```

### Loading button

```jsx
<Button loading={isSaving}>
  Saving...
</Button>
```

### Form submission

```jsx
<Button type="submit" loading={isSubmitting}>
  Login
</Button>
```

### Interaction states

- Default
- Hover
- Focus-visible
- Pressed
- Disabled
- Loading

### Assets

Button backgrounds:
`client/public/assets/ui/buttons/`

Shared icons:
`client/public/assets/ui/icons/`

Use existing assets instead of adding duplicate files.

### Development preview

Start the Vite development server:

```bash
npm --prefix client run dev
```

Open:

http://localhost:5173/previews/button-preview.html

Use the port reported by Vite if different.

The preview is a development tool and is not a game route.

### Tests

```bash
npm --prefix client test -- src/components/ui/Button.test.jsx
```

### Design notes

- Text and icons are rendered separately from background images.
- Original graphical proportions are preserved.
- Styles are scoped using CSS Modules.
- Cinzel is preferred, with Georgia as a fallback.
- No additional dependencies are required.
- Business logic belongs to the consuming component.
- Loading and disabled states prevent button interaction.
- Mobile support is outside the MVP scope.

### Pending coordination

- Shared font installation.
- Asset provenance and licensing documentation.
- Final team approval and issue assignment.



## Panel

A reusable graphical container for screen content.

### Files

- `client/src/components/ui/Panel.jsx`
- `client/src/components/ui/Panel.module.css`
- `client/src/components/ui/Panel.test.jsx`

### Import

From a component inside `client/src/pages/`:

```jsx
import Panel from '../components/ui/Panel';
```

### Props

| Prop | Default | Description |
|---|---|---|
| children | - | Panel content |
| variant | result | Graphical frame |
| className | '' | Custom outer panel class |
| contentClassName | '' | Custom inner content class |

Additional HTML attributes are forwarded to the outer div.

### Variants

| Variant | Suggested usage |
|---|---|
| nautical | Wide welcome panels |
| nautical-vertical | Login and registration |
| about | Information screens |
| parchment | Short instructions |
| pause | Pause menu |
| profile | Player status |
| result | Mission results |

### Basic usage

```jsx
<Panel variant="result">
  <h2>Level Complete</h2>
  <p>Well done, Captain!</p>
  <Button>Continue</Button>
</Panel>
```

### Custom content layout

```jsx
<Panel
  variant="profile"
  className={styles.profilePanel}
  contentClassName={styles.profileContent}
>
  <h2>Player Details</h2>
</Panel>
```

Example local CSS Module:

```css
.profilePanel {
  --panel-width: 360px;
}

.profileContent {
  justify-content: flex-start;
  padding-top: 40cqi;
  gap: 0.75rem;
}
```

### Layout responsibilities

- Panel preserves the original graphical aspect ratio.
- Each consuming screen controls its content layout.
- Panel does not automatically expand to fit its children.
- Use contentClassName to adjust content positioning,
  spacing and layout.
- Verify content fit at supported desktop viewport sizes.
- Some assets include built-in titles or decorations.
  Avoid placing duplicate titles over those assets.
- Do not stretch or distort the background image.
- Do not modify shared styles for a single screen
  without team coordination.

### Assets

`client/public/assets/ui/panels/`

### Development preview

```bash
npm --prefix client run dev
```

Open:

http://localhost:5173/previews/panel-preview.html

The preview contains illustrative content only.
It is not a final screen implementation or game route.

### Tests

```bash
npm --prefix client test -- src/components/ui/Panel.test.jsx
```

### Pending coordination

- Final screen-specific layout adjustments.
- Asset provenance and licensing documentation.
- Shared font installation.
- Final team approval and issue assignment.
