
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Button from './Button';

const variants = [
  'parchment',
  'teal',
  'navy',
  'charcoal',
  'gold',
  'burgundy',
];

const sizes = ['small', 'medium', 'large'];

const sectionStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '16px',
  marginBottom: '24px',
};

export default function ButtonPreview() {
  const [clickCount, setClickCount] = useState(0);

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#122e2e',
        color: '#f3dfb2',
        padding: '24px',
        boxSizing: 'border-box',
        fontFamily: 'Georgia, serif',
      }}
    >
      <h1>OFF COURSE - Button Showcase</h1>

      <h2>1. Variants</h2>

      <section style={sectionStyle}>
        {variants.map((variant) => (
          <Button key={variant} variant={variant}>
            {variant.toUpperCase()}
          </Button>
        ))}
      </section>

      <h2>2. Sizes</h2>

      <section style={sectionStyle}>
        {sizes.map((size) => (
          <Button key={size} size={size}>
            {size.toUpperCase()}
          </Button>
        ))}
      </section>

      <h2>3. Buttons with Icons</h2>

      <section style={sectionStyle}>
        <Button
          variant="parchment"
          icon={
            <img
              src="/assets/ui/icons/icon-register-teal.png"
              alt=""
            />
          }
        >
          Register
        </Button>

        <Button
          variant="teal"
          icon={
            <img
              src="/assets/ui/icons/icon-login-gold.png"
              alt=""
            />
          }
        >
          Login
        </Button>

        <Button
          variant="navy"
          icon={
            <img
              src="/assets/ui/icons/icon-info-gold.png"
              alt=""
            />
          }
        >
          About
        </Button>
      </section>

      <h2>4. Interaction States</h2>

      <section style={sectionStyle}>
        <Button
          onClick={() => setClickCount((count) => count + 1)}
        >
          Click Me ({clickCount})
        </Button>

        <Button variant="teal" disabled>
          Disabled
        </Button>

        <Button variant="gold" loading>
          Saving...
        </Button>
      </section>

      <h2>5. Game Actions</h2>

      <section style={sectionStyle}>
        <Button>Start Mission</Button>
        <Button variant="gold">Next Level</Button>
        <Button variant="teal">Try Again</Button>
        <Button variant="navy">Return to Menu</Button>
        <Button variant="burgundy">Exit Game</Button>
      </section>

      <h2>6. Longer Labels</h2>

      <section style={sectionStyle}>
        <Button size="small">Return to Menu</Button>
        <Button>Continue to Next Level</Button>
        <Button size="large">Continue Your Adventure</Button>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <ButtonPreview />
);
