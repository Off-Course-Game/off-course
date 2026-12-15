import { AuthForm } from '../components/auth/AuthForm.jsx';
import { AuthLayout } from '../components/auth/AuthLayout.jsx';

export default function RegisterPage({
  onAuthenticated,
  onLogin,
  onHome,
}) {
  return (
    <AuthLayout mode="register">
      <AuthForm
        mode="register"
        onAuthenticated={onAuthenticated}
        alternateAction={onLogin}
        onHome={onHome}
      />
    </AuthLayout>
  );
}
