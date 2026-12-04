import { useRef, type ReactNode } from 'react';
import { shareChart } from '../lib/shareChart.ts';
import { Icon } from '../ui/Icon.tsx';
import { useToast } from '../ui/Toast.tsx';

/** Card around a chart with a one-tap share-as-image button. */
export function ChartCard({ title, subtitle, children, footnote, summary }: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footnote?: string;
  /** One plain sentence above the chart saying what it shows ("Sales rose every year…"). */
  summary?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const toast = useToast();

  const share = async () => {
    const svg = ref.current?.querySelector<SVGSVGElement>('svg.chart');
    if (!svg) return;
    try {
      const legend = [...(ref.current?.querySelectorAll<HTMLElement>('[data-legend-name]') ?? [])].map((el) => ({
        name: el.dataset.legendName!, value: el.dataset.legendValue!, color: el.dataset.legendColor!,
      }));
      const how = await shareChart(svg, title, subtitle, legend);
      if (how === 'downloaded') toast('Chart saved as image');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('Couldn’t share the chart');
    }
  };

  return (
    <section className="card" ref={ref}>
      <div className="spread" style={{ alignItems: 'flex-start', marginBottom: 10 }}>
        <div>
          <h3 className="title-m">{title}</h3>
          <p className="muted" style={{ fontSize: 13 }}>{subtitle}</p>
        </div>
        <button className="icon-btn" onClick={share} aria-label={`Share chart: ${title}`}><Icon name="share" size={18} /></button>
      </div>
      {summary && <p className="chart-summary">{summary}</p>}
      {children}
      {footnote && <p className="chart-tip" style={{ marginTop: 10 }}>{footnote}</p>}
    </section>
  );
}
