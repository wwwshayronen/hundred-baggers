import type { Report } from '@hb/shared';
import { buildOverview } from '../../lib/overview.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';

export function CopyOverviewButton({ report, label = false }: { report: Report; label?: boolean }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(buildOverview(report));
      toast('Overview copied — paste it into any AI agent');
    } catch {
      toast('Copy failed — your browser blocked the clipboard');
    }
  };
  return label
    ? <button className="btn small" onClick={copy}><Icon name="copy" size={16} /> Copy overview</button>
    : <button className="icon-btn" onClick={copy} aria-label="Copy overview for another AI agent"><Icon name="copy" size={18} /></button>;
}
