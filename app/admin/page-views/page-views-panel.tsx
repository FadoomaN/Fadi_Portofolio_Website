'use client';

import { useState } from 'react';
import { Screen, Section } from '../components/screen';
import Tabs from '../components/tabs';
import { Loading, useLoaded } from '../use-loaded';
import { comparisonOf, type DayViews } from './view-bars';
import ViewChart from './view-chart';
import './page-views.css';

type PageViews = { path: string; title: string; views: number };
type Report = { total: number; before: number; days: DayViews[]; pages: PageViews[] };

const PERIODS = [
  ['7', '7 days'],
  ['30', '30 days'],
  ['90', '90 days'],
  ['365', 'A year'],
] as const;
type Period = (typeof PERIODS)[number][0];

export default function PageViewsPanel() {
  const [period, setPeriod] = useState<Period>('30');
  return (
    <Screen
      title="Page views"
      description="How often the pages of the website were opened. A page that is opened again counts again, also when you do it yourself. Nothing is stored about who opened it."
    >
      <div className="content-filters">
        <Tabs label="Period" tabs={PERIODS} chosen={period} onChoose={setPeriod} />
      </div>
      <PeriodReport key={period} period={period} />
    </Screen>
  );
}

function PeriodReport({ period }: { period: Period }) {
  const { result, error, retry } = useLoaded<Report>(`/api/admin/page-views?days=${period}`);
  if (!result) return <Loading error={error} retry={retry} />;
  const { total, before, days, pages } = result;
  return (
    <>
      <p className="view-total">
        <strong>{total.toLocaleString('en-GB')}</strong> {total === 1 ? 'view' : 'views'}
        <small>{comparisonOf(total, before, Number(period))}</small>
      </p>
      {total > 0 && <ViewChart days={days} />}
      <Section title="Pages" description="The most opened first.">
        <MostOpened pages={pages} />
      </Section>
    </>
  );
}

function MostOpened({ pages }: { pages: PageViews[] }) {
  if (!pages.length) return <p className="content-quiet is-wide">No page was opened in this period.</p>;
  const most = pages[0].views;
  return (
    <ol className="view-pages is-wide">
      {pages.map(({ path, title, views }) => (
        <li key={path}>
          <a href={`https://fadialhazim.com${path}`} target="_blank" rel="noreferrer">
            {title || path}
          </a>
          <span>{views.toLocaleString('en-GB')}</span>
          <i aria-hidden="true" style={{ width: `${(views / most) * 100}%` }} />
        </li>
      ))}
    </ol>
  );
}
