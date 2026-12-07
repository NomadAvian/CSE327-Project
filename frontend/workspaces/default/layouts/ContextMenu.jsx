// a small placeholder menu which opens where the user clicked
export default function ContextMenu({ contextMenu, actions, onClose }) {
  if (!contextMenu) return null;

  return (
    <div
      className="context-menu"
      role="menu"
      aria-label="Note actions"
      style={{ left: contextMenu.x, top: contextMenu.y }}
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {actions.map((action) => (
        <button
          type="button"
          role="menuitem"
          className={action.danger ? "is-danger" : ""}
          key={action.label}
          onClick={() => {
            onClose();
            action.run();
          }}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}
