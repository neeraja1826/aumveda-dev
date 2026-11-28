export default function AdminTableWrapper({ children, className = '' }) {
  return <div className={className}>{children}</div>;
}