import { AuthForm } from '../components/auth/AuthForm.jsx';
import { AuthLayout } from '../components/auth/AuthLayout.jsx';

export default function LoginPage({
  onAuthenticated,
  onRegister,
  onHome,
}) {
  return (
    <AuthLayout mode="login">
      <AuthForm
        mode="login"
        onAuthenticated={onAuthenticated}
        alternateAction={onRegister}
        onHome={onHome}
      />
    </AuthLayout>
  );
}
