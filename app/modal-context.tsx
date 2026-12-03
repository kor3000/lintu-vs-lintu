'use client';

import React, { createContext, useContext, useEffect, useState, useRef, RefObject } from "react";
import Button from 'react-bootstrap/Button';
import Modal from 'react-bootstrap/Modal';
import ModalDialog, { ModalDialogProps } from 'react-bootstrap/ModalDialog';
import Dropdown from 'react-bootstrap/Dropdown';
import DropdownButton from 'react-bootstrap/DropdownButton';
import Draggable from 'react-draggable';
import { Trans, useT, useChangeLanguage } from 'next-i18next/client';
import { uiLanguages, type UiLanguage } from '../i18n.config';
import { MaterialSymbolsClose } from "./common/icons"
import Logger from "./common/logger";
import languageStore from "./stores/language-store";
import { type LanguageDetails } from "./actions";

type ModalType = "info" | "settings";

type ModalContextValue = {
  activeModal: ModalType | null;
  toggleModal: (modal: ModalType) => void;
  closeModal: () => void;
};

export interface DraggableModalDialogProps extends ModalDialogProps {
  nodeRef?: RefObject<HTMLElement>;
}

const ModalContext = createContext<ModalContextValue | undefined>(undefined);

export function useModal() {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error("useModal must be used within a ModalProvider");
  }
  return context;
}

const DraggableModalDialog = ({ nodeRef, ...props }: DraggableModalDialogProps) => {
  return (
    <Draggable nodeRef={nodeRef}>
      <ModalDialog {...props} />
    </Draggable>
  );
};

const findUiLanguage = (code: string) => {
  const lang = uiLanguages.find((l) => l.code === code);
  if (lang) return lang;

  Logger.warn(`Unable to find language with code "${code}" among UI languages. Using English as fallback.`);
  return { code: 'en', localName: 'English' };
}

const findNameLanguage = (code: string, langs: LanguageDetails[]) => {
  let lang = langs.find((l) => l.code === code);
  if (lang) return lang;

  if (code !== 'en') {
    Logger.warn(`Unable to find language with code "${code}" among database languages. Using English as fallback.`);
    lang = langs.find((l) => l.code === 'en');
    if (lang) return lang;
  }

  Logger.error('No suitable candidate found among database languages.')

  return { name: 'English', code: 'en', _count: { speciesNames: 0 }};
}

type ModalProps = {
  children: React.ReactNode;
  nameLanguages: LanguageDetails[]
}
export const ModalProvider = ({ nameLanguages, children }: ModalProps) => {
  const { t, i18n } = useT();
  const [activeModal, setActiveModal] = useState<ModalType | null>(null);
  const [uiLang, setUiLang] = useState<UiLanguage>(findUiLanguage(i18n.language));
  const [nameLang, setNameLang] = useState<LanguageDetails>(findNameLanguage(languageStore.nameLang, nameLanguages));
  const [filterText, setFilterText] = useState<string>('');
  const nodeRef = useRef<HTMLDivElement>(null);
  const changeLanguage = useChangeLanguage()

  const closeModal = () => {
    setFilterText('');
    setActiveModal(null);
  };
  const toggleModal = (modal: ModalType) => {
    setActiveModal((currentModal) => currentModal === modal ? null : modal);
  };

  useEffect(()=> {
    const langUpdate = {
      update: (code: string) => {
        if (code === nameLang.code) return;

        setNameLang(findNameLanguage(code, nameLanguages))
      }
    };
    languageStore.addObserver(langUpdate);
    const lang = localStorage.getItem('speciesNameLanguage');

    if (lang && lang !== languageStore.nameLang) {
      languageStore.setNameLang(lang);
    }
    return () => languageStore.removeObserver(langUpdate);
  }, [])

  useEffect(() => {
    if (!activeModal) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeModal]);

  let modalTitle: string = '';
  let modalContent: React.JSX.Element | null = null;
  let modalFooter: React.JSX.Element | null = null;
  const closeBtn = (isPrimary = true) => (
    <Button variant={isPrimary ? "primary" : "secondary"} onClick={closeModal}>
      {t('close')}
    </Button>
  );

  if (activeModal === "info") {
    modalTitle = t('info');
    const aProps = { target: "_blank", rel: "noopener noreferrer" };
    modalContent = (
      <>
        <p>
          <Trans
            t={t}
            i18nKey="info_modal.p1"
            components={{ anchor: <a {...aProps} href="https://github.com/kor3000/lintu-vs-lintu" title={t('info_modal.lintu_link_title')} /> }}
          />
        </p>
        <p>
          <Trans
            t={t}
            i18nKey="info_modal.p2"
            components={{ anchor: <a {...aProps} href="https://github.com/birdnet-team/birdnet-taxonomy" title={t('info_modal.birdnet_link_title')} /> }}
          />
        </p>
        <p>
          <Trans
            t={t}
            i18nKey="info_modal.p3"
            components={{ anchor: <a {...aProps} href="https://www.svgrepo.com/" title={t('info_modal.icon_link_title')} /> }}
          />
        </p>
      </>
    );
    modalFooter = closeBtn();
  } else if (activeModal === "settings") {
    modalTitle = t('settings');
    const txt = filterText.trim().toLowerCase()
    const opts = txt === ''
      ? nameLanguages
      : nameLanguages.filter((l) => l.name.toLowerCase().includes(txt));
    modalContent = (
      <div className="dropdown-container">
        <div className="setting-container">
          <div>{t('settings_modal.select_ui_lang')}</div>
          <DropdownButton
            id="ui-lang-dropdown-button"
            title={uiLang.localName}
            onSelect={(key) => {
              if (!key) return;

              const lang = uiLanguages.find((l) => l.code === key);
              if (lang) {
                setUiLang(lang);
              }
            }}
          >
            {uiLanguages.map((l) => (
              <Dropdown.Item
                key={`ui-lang-${l.code}`}
                eventKey={l.code}
                active={l.code === uiLang.code}
              >
                {l.localName}
              </Dropdown.Item>
            ))}
          </DropdownButton>
        </div>
        <div className="setting-container">
          <div>{t('settings_modal.select_species_lang')}</div>
          <DropdownButton
            id="name-lang-dropdown-button"
            className="scroll-dropdown"
            title={`${nameLang.name} ${t('settings_modal.speciesCount', {count: nameLang._count.speciesNames})}`}
            onSelect={(key) => {
              if (!key) return;

              const lang = findNameLanguage(key, nameLanguages)
              if (lang) {
                setNameLang(lang);
              }
            }}
          >
            <input
              type="text"
              placeholder={t('settings_modal.search')}
              className="search-filter-input"
              onChange={(e) => setFilterText(e.target.value)}
            />
            <Dropdown.Divider />
            <div className="scrollable-items">
              {opts.map((l) => (
                <Dropdown.Item
                  key={`name-lang-${l.code}`}
                  eventKey={l.code}
                  active={l.code === nameLang.code}
                >
                  <span>{l.name}{' '}</span>
                  <span>{t('settings_modal.speciesCount', {count: l._count.speciesNames})}</span>
                </Dropdown.Item>
              ))}
            </div>
          </DropdownButton>
        </div>
      </div>
    );
    const saveChanges = () => {
      changeLanguage(uiLang.code);
      if (nameLang.code !== languageStore.nameLang) {
        languageStore.setNameLang(nameLang.code);
        localStorage.setItem('speciesNameLanguage', nameLang.code);
      }
      closeModal();
    };
    modalFooter = (
      <>
        {closeBtn(false)}
        <Button variant="primary" onClick={saveChanges}>
          {t('save_changes')}
        </Button>
      </>
    );
  }

  return (
    <ModalContext.Provider value={{ activeModal, toggleModal, closeModal }}>
      {children}
      {activeModal && (
        <Modal
          show={!!activeModal}
          onHide={closeModal}
          nodeRef={nodeRef}
          dialogAs={DraggableModalDialog}
          backdrop
        >
        <Modal.Header ref={nodeRef}>
          <Modal.Title>{modalTitle}</Modal.Title>
          <button
            className="modal-close-button close-button"
            type="button"
            aria-label="Close modal"
            onClick={closeModal}
          >
            <MaterialSymbolsClose />
          </button>
        </Modal.Header>
        <Modal.Body>{modalContent}</Modal.Body>
        <Modal.Footer>{modalFooter}</Modal.Footer>
      </Modal>
      )}
    </ModalContext.Provider>
  );
};
