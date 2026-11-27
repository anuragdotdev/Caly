import { Modal } from '../ui/Modal';
import type { Contest } from '../../features/competitive/types';

export function ContestDetailsModal({ contest, onClose, onRemove }: { contest: Contest | null; onClose: () => void; onRemove: (id: string) => void }) {
  return <Modal open={!!contest} title="Contest details" onClose={onClose} footer={<button type="button" className="text-[12px] text-danger" onClick={() => contest && onRemove(contest.id)}>Remove from calendar</button>}>
    {contest && <>
      <p className="text-[14px] text-text">{contest.name}</p>
      <p className="text-[12px] text-text-2">{contest.platform === 'codechef' ? 'CodeChef' : 'Codeforces'} · {contest.categories.join(', ')}</p>
      <p className="text-[12px] text-text-2">{new Date(contest.startTime).toLocaleString()} · {contest.duration} minutes</p>
      <a href={contest.url} target="_blank" rel="noopener noreferrer" className="text-[12px] text-accent">Open contest ↗</a>
    </>}
  </Modal>;
}
