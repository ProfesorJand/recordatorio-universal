import { url } from '../lib/config';
import type { Task } from '../lib/types';
import { eff, isOverdue, priorityInfo } from '../lib/priority';
import { relative, toLocalInput } from '../lib/time';
import { myTz } from '../stores/session';
import { Avatar } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');
const addDays = (key: string, n: number) => {
  const d = new Date(key + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

/** "Hoy", "Mañana", "jue 10/12" */
function dayLabel(key: string, today: string): string {
  if (key === today) return 'Hoy';
  if (key === addDays(today, 1)) return 'Mañana';
  const d = new Date(key + 'T12:00:00Z');
  const wd = d.toLocaleDateString('es', { weekday: 'short', timeZone: 'UTC' });
  return `${wd} ${key.slice(8)}/${key.slice(5, 7)}`;
}

/**
 * Línea de tiempo a la derecha: solo tareas con fecha límite, en orden,
 * agrupadas por día (en tu hora). Arriba de todo, las vencidas.
 */
export default function DueTimeline({ tasks, onClose }: { tasks: Task[]; onClose?: () => void }) {
  const tz = myTz();
  const today = toLocalInput(new Date().toISOString(), tz).slice(0, 10);
  const items = tasks
    .filter((t) => t.due_at && t.status !== 'completada' && t.status !== 'en_revision')
    .sort((a, b) => a.due_at!.localeCompare(b.due_at!));

  const overdue = items.filter((t) => isOverdue(t));
  const byDay = new Map<string, Task[]>();
  for (const t of items.filter((x) => !isOverdue(x))) {
    const k = toLocalInput(t.due_at!, tz).slice(0, 10);
    byDay.set(k, [...(byDay.get(k) || []), t]);
  }

  const Item = ({ t }: { t: Task }) => {
    const p = priorityInfo(eff(t));
    return (
      <a href={url(`/tarea/?id=${t.id}`)} className="tl-item" title={t.title}>
        <span className="tl-dot" style={{ background: p.color }} />
        <span style={{ minWidth: 0, flex: 1 }}>
          <span className="tl-title">{t.status === 'bloqueada' ? '🔒 ' : ''}{t.title}</span>
          <span className="tiny muted">
            {toLocalInput(t.due_at!, tz).slice(11)} · {p.label}{isOverdue(t) ? ` · venció ${relative(t.due_at)}` : ''}
          </span>
        </span>
        <Avatar person={t.assignee} size={20} />
      </a>
    );
  };

  return (
    <aside className="timeline card" data-tour="timeline">
      <div className="row between" style={{ marginBottom: 6 }}>
        <strong>📅 Próximas entregas</strong>
        {onClose && <button className="btn sm ghost" onClick={onClose} aria-label="Ocultar línea de tiempo">✕</button>}
      </div>
      {items.length === 0 && <p className="tiny muted">No hay tareas con fecha límite en este filtro.</p>}

      {overdue.length > 0 && (
        <div className="tl-day late">
          <div className="tl-head">⚠️ Vencidas ({overdue.length})</div>
          {overdue.map((t) => <Item key={t.id} t={t} />)}
        </div>
      )}
      {[...byDay.entries()].map(([k, list]) => (
        <div key={k} className={`tl-day ${k === today ? 'today' : ''}`}>
          <div className="tl-head">{dayLabel(k, today)} <span className="muted">({list.length})</span></div>
          {list.map((t) => <Item key={t.id} t={t} />)}
        </div>
      ))}
    </aside>
  );
}
