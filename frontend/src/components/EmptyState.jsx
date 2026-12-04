export default function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="empty">
      {Icon && <Icon size={40} aria-hidden="true" />}
      <h2 className="empty-state__title">{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
