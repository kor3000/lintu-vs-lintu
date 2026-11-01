'use client'

import Image from "next/image";
import React, { useEffect, useState, useReducer, useRef } from "react";
import { useT } from 'next-i18next/client';
import { getSpeciesByIds } from "./actions";
import { /*SizeData,*/ SpeciesActionKind, SpeciesAction } from "./common/types";
import { MaterialSymbolsClose } from "./common/icons"
import languageStore from "./stores/language-store";
import speciesStore from "./stores/species-store";

type DatabaseSpecies = Awaited<ReturnType<typeof getSpeciesByIds>>[number];
type SpeciesStateAction =
  | { type: "add"; species: DatabaseSpecies; }
  | { type: "remove"; id: number; }
  | { type: "replace"; speciesArray: DatabaseSpecies[]; };

const speciesReducer = (
  state: DatabaseSpecies[],
  action: SpeciesStateAction
) => {
  switch (action.type) {
    case "remove":
      return state.filter((species) => species.id !== action.id);
    case "add":
      return state.some((species) => species.id === action.species.id)
        ? state
        : [...state, action.species];
    case "replace":
      return action.speciesArray;
    default:
      return state;
  }
};

const SpeciesContainer = () => {
  const [speciesState, dispatch] = useReducer(speciesReducer, []);
  const [nameLang, setNameLang] = useState<string>(languageStore.nameLang);
  const prevNameLang = useRef<string>(languageStore.nameLang);
  const [lastAction, setLastAction] = useState<SpeciesAction | null>(speciesStore.lastAction);
  const { t } = useT();

  useEffect(() => {
    const nameLangObserver = {
      update: (lang: string) => { setNameLang(lang); }
    }
    const lastActionObserver = {
      update: (action: SpeciesAction)  => { setLastAction(action); }
    }

    languageStore.addObserver(nameLangObserver);
    speciesStore.addObserver(lastActionObserver);

    return () => {
      languageStore.removeObserver(nameLangObserver);
      speciesStore.removeObserver(lastActionObserver);
    }
  }, []);

  useEffect(() => {
    if (!lastAction || nameLang !== prevNameLang.current) return;

    if (lastAction.type === SpeciesActionKind.REMOVE) {
      dispatch({ type: "remove", id: lastAction.id });
      return;
    }

    getSpeciesByIds([lastAction.id], nameLang).then((species) => {
      if (species.length === 0) return;
      dispatch({ type: "add", species: species[0] });
    });
  }, [lastAction, nameLang]);

  useEffect(() => {
    if (nameLang === prevNameLang.current) return;

    prevNameLang.current = nameLang;
    if (speciesState.length === 0) return;

    const ids = speciesState.map((s) => s.id);
    getSpeciesByIds(ids, nameLang).then((species) => {
      dispatch({ type: "replace", speciesArray: species });
    });
  }, [nameLang, speciesState])

  /*const renderSizeData = (type: string, size: SizeData | undefined) => {
    const label = <b>{type}:</b>;
    const value = size
      ? `${size.min}–${size.max} ${size.unit}`
      : <span className="not-available">(not available)</span>;

    return <p>{label} {value}</p>;
  }*/

  const renderSpecies = () => {
    return speciesState.map((s) => {
      const key = `bird-${s.id}`;
      const nameLatin = s.scientificName;
      const nameCommon = s.names[0]?.name
      const name = nameCommon ?? nameLatin;
      const nameBrackets = nameCommon ? `(${nameLatin})` : '';
      /*const size = s.size as {
        length?: SizeData;
        wingspan?: SizeData;
        weight?: SizeData;
      };*/
      return (
        <div key={key} className="species-container">
          <div className="species-name-container">
            <div
              className="close-button"
              title="Remove from comparison"
              onMouseUp={() => speciesStore.changeSelectedSpecies(s.id)}
            >
              <MaterialSymbolsClose />
            </div>
            <div className="species-name">
              <h1>{name}</h1>
              {!!nameCommon && <h2><i>{nameBrackets}</i></h2>}
            </div>
          </div>
          {s.images[0]?.url && (
            <div className="species-image">
              <a
                href={s.images[0].license.url}
                target="_blank"
                rel="noopener noreferrer"
                title={`${s.images[0].attribution}. ${t('view_license')}`}
              >
                <Image
                  src={s.images[0].url}
                  alt={`${name} ${nameBrackets}`}
                  fill
                  style={{ objectFit: "cover", objectPosition: "center" }}
                  sizes="35vw"
                />
              </a>
            </div>
          )}
          <div className="species-subheader">
            {t('scientific_class')}
          </div>
          <div className="species-content">
            <p><b>{t('family')}:</b> {s.genus.family.name}</p>
            <p><b>{t('order')}:</b> {s.genus.family.order.name}</p>
          </div>
          {/*<div className="species-subheader">
            Size
          </div>
          <div className="species-content">
            {renderSizeData("Length", size.length)}
            {renderSizeData("Wingspan", size.wingspan)}
            {renderSizeData("Weight", size.weight)}
          </div>*/}
        </div>
      )
    })
  };

  return renderSpecies();
};

export default SpeciesContainer;