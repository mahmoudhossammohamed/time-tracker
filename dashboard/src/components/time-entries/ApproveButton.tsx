import { toast } from 'sonner';
import { useApproveEntry } from '../../hooks/useTimeEntries';
import { errorMessage } from '../../lib/api';
import type { TimeEntry } from '../../lib/types';
import { CheckIcon } from '../icons';
import { Button } from '../ui/Button';

export function ApproveButton({ entry }: { entry: TimeEntry }) {
  const approve = useApproveEntry();
  const name = entry.profile?.name ?? 'the employee';

  const onClick = () => {
    approve.mutate(entry.id, {
      onSuccess: () => toast.success(`Entry for ${name} approved`),
      onError: (err) => toast.error(errorMessage(err, 'Could not approve the entry')),
    });
  };

  return (
    <Button
      variant="success"
      size="sm"
      onClick={onClick}
      loading={approve.isPending}
      icon={<CheckIcon className="size-3.5" />}
    >
      Approve
    </Button>
  );
}
