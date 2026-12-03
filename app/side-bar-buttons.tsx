'use client'

import React, { useState } from "react";
import { useT } from 'next-i18next/client';
import { LucideBird, LucideImage, LucideRuler } from "./common/icons"
import viewStore, { type ViewType } from "./stores/view-store";


const renderIcon = (target: ViewType) => {
  switch (target) {
    case 'images':
      return <LucideImage />;
    case 'sizes':
      return <LucideRuler />;
    default:
      return <LucideBird />;
  }
}

const SideBarButtons = () => {
  const [activeView, setActiveView] = useState<ViewType>(viewStore.view);
  const { t } = useT();

  const renderButton = (target: ViewType) => {
    const isActive = target === activeView;
    const activeCls = isActive ? ' active' : '';

    return (
      <button
        className={`button ${target}-button${activeCls}`}
        title={t(`view.${target}`)}
        type="button"
        aria-label={t(`view.${target}`)}
        aria-expanded={isActive}
        onClick={() => {
          setActiveView(target);
          viewStore.setView(target);
        }}
      >
        {renderIcon(target)}
      </button>
    )
  };

  return (
  <div className="side-bar-button-container">
    {renderButton('overview')}
    {renderButton('images')}
    {renderButton('sizes')}
    </div>
  );
};

export default SideBarButtons;