import { Link, Outlet } from 'react-router-dom'

const routes = [
    { path: '/', label: 'Welcome' },
    { path: '/register', label: 'Registration' },
    { path: '/login', label: 'Login' },
    { path: '/onboarding', label: 'Onboarding' },
    { path: '/status', label: 'Status' },
    { path: '/gameplay', label: 'Gameplay' },
    { path: '/results', label: 'Results' },
]

function AppLayout() {
    return (
        <div className="app-layout">
            {/* Development-only navigation for testing routes */}
            {import.meta.env.DEV && (
                <nav className="dev-navigation" aria-label="Development navigation">
                    {routes.map((route) => (
                        <Link key={route.path} to={route.path}>
                            {route.label}
                        </Link>
                    ))}
                </nav>
            )}

            <main>
                <Outlet />
            </main>
        </div>
    )
}

export default AppLayout