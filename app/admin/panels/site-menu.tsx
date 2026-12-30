'use client';

import { completeMenu, MAX_MENU_LABEL, SITE_MENU, type MenuItem, type MenuPage } from '@/lib/menu';
import { CheckField, TextField } from '../components/field';
import OrderButtons, { moved } from '../components/order-buttons';
import { Screen } from '../components/screen';
import StoredForm from '../components/stored-form';
import { openPath, PAGE_TEXTS } from '../content/content-kinds';
import { confirmDiscard } from '../unsaved-changes';

type StoredMenu = { items: MenuItem[]; updatedAt: string };

const ownPage = (page: MenuPage) => SITE_MENU.find((candidate) => candidate.page === page)!;

export default function SiteMenuPanel() {
  return (
    <Screen
      title="Menu"
      description="The names at the top of the website, in this order. Short names fit best. A page that is not in the menu still opens for anyone who has its address, and the search and search engines still find it."
      actions={
        <button
          type="button"
          className="admin-button"
          onClick={() => {
            if (confirmDiscard()) openPath(PAGE_TEXTS);
          }}
        >
          Back to page texts
        </button>
      }
    >
      <StoredForm<StoredMenu> path="/api/admin/settings/menu" label="Save menu">
        {({ value, change }) => <MenuItems items={completeMenu(value.items)} onChange={(items) => change({ items })} />}
      </StoredForm>
    </Screen>
  );
}

type Props = { items: MenuItem[]; onChange: (items: MenuItem[]) => void };

function MenuItems({ items, onChange }: Props) {
  const changeItem = (page: MenuPage, changes: Partial<MenuItem>) =>
    onChange(items.map((item) => (item.page === page ? { ...item, ...changes } : item)));
  return (
    <ol className="admin-stack site-menu">
      {items.map(({ page, label, visible }, index) => {
        const { label: ownName, href } = ownPage(page);
        return (
          <li key={page}>
            <div className="admin-stack-row">
              <TextField
                label={`Name of ${ownName}`}
                value={label}
                max={MAX_MENU_LABEL}
                placeholder={ownName}
                hint={`fadialhazim.com${href}`}
                onChange={(next) => changeItem(page, { label: next })}
              />
              <CheckField
                label={`Show ${ownName}`}
                checked={visible}
                onChange={(next) => changeItem(page, { visible: next })}
              />
              <OrderButtons
                name={ownName}
                index={index}
                count={items.length}
                onMove={(direction) => onChange(moved(items, index, direction))}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
