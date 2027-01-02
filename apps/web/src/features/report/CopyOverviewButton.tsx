import type { Report } from '@hb/shared';
import { buildOverview } from '../../lib/overview.ts';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';

/** The whole report as text, to paste into another AI and ask more. */
export function CopyOverviewButton({ report }: { report: Report }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(buildOverview(report));
      toast('Research copied — paste it into any AI to ask more');
    } catch {
      toast('Copy failed — your browser blocked the clipboard');
    }
  };
  return <button className="btn small" onClick={copy}><Icon name="copy" size={16} /> Copy for AI</button>;
}
