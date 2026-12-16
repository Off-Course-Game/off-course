import { Link } from 'react-router-dom'

function PlaceholderPage({ title }) {
  return (
    <section className="placeholder-page">
      <h1>{title}</h1>
      <p>This screen is under development.</p>
      <Link to="/">Back to Welcome</Link>
    </section>
  )
}

export default PlaceholderPage