'use client'

import Image from "next/image";
import React, { useEffect, useState, useReducer, useRef } from "react";
import { useT } from 'next-i18next/client';
import { IUCNCategory } from "../generated/prisma/enums"
import { getSpeciesByIds } from "./actions";
import { /*SizeData,*/ SpeciesActionKind, SpeciesAction } from "./common/types";
import { MaterialSymbolsClose, VerticalDash, ThreatenedGroupBracket } from "./common/icons"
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

const identifierData = {
  // cornellLabCode: { name: 'Cornell lab', url: ''},
  avibaseId: { name: 'AviBase', url: 'https://avibase.bsc-eoc.org/species.jsp?avibaseid=<'},
  inatId: { name: 'iNaturalist', url: 'https://inaturalist.org/taxa/<'},
  ebirdCode: { name: 'eBird', url: 'https://ebird.org/species/<'},
  gbifId: { name: 'GBIFD', url: 'https://www.gbif.org/species/<'},
  birdlifeId: { name: 'BirdLife', url: 'https://datazone.birdlife.org/species/factsheet/<'},
  // macaulayCode: { name: 'Macaulay', url: ''},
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

  const renderTaxonomyData = (s: DatabaseSpecies) => {
    return (
      <>
        <div className="species-subheader">
          {t('scientific_class')}
        </div>
        <div className="species-content">
          <table>
            <tbody>
              <tr>
                <th scope="row">{t('order')}:</th><td>{s.genus.family.order.name}</td>
              </tr>
              <tr>
                <th scope="row">{t('family')}:</th><td>{s.genus.family.name}</td>
              </tr>
              <tr>
                <th scope="row">{t('genus')}:</th><td>{s.genus.name}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </>
    );
  };

  const renderResources = (s: DatabaseSpecies) => {
    return (
      <>
        <div className="species-subheader">
          {t('resources')}
        </div>
        <div className="species-content link-spread">
          {s.resourceUrls.map((r, i) => (
            <a
              key={`resource-${s.id}-${i}`}
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              title={t('open_in_new_tab')}
            >{r.resource.name}</a>
          ))}
        </div>
      </>
    );
  };

  const renderIdRow = (val: string | number | null, key: string) => {
    if (!val) return null;

    const base = identifierData[key as keyof typeof identifierData];

    return (
      <tr key={`id-row-${key}`}>
        <th scope="row">{base.name}:</th>
        <td>
          <a
            href={base.url.replace('<', String(val))}
            target="_blank"
            rel="noopener noreferrer"
            title={t('open_in_new_tab')}
          >{val}</a>
        </td>
      </tr>
    );
  };

  const renderIdentifiers = (s: DatabaseSpecies) => {
    return (
      <>
        <div className="species-subheader">
          {t('taxon_identifiers')}
        </div>
        <div className="species-content">
          <table>
            <tbody>
              {Object.keys(identifierData).map((k) => {
                const value = s[k as keyof DatabaseSpecies];
                return renderIdRow(
                  typeof value === "string" || typeof value === "number" ? value : null,
                  k
                );
              })}
            </tbody>
          </table>
        </div>
      </>
    );
  };

  const renderConservationStatus = (iucn: IUCNCategory | undefined) => {
    if (!iucn) return null;

    return (
      <>
        <div className="species-subheader">
          {t('conservation_status')}
        </div>
        <div className="species-content">
          <ConservationStatus iucn={iucn} />
        </div>
      </>
    )
  }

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
          {renderConservationStatus(s.IUCN)}
          {renderTaxonomyData(s)}
          {renderIdentifiers(s)}
          {renderResources(s)}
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

const ConservationStatus = ({ iucn }:{ iucn: IUCNCategory }) => {
  const { t } = useT('common', { keyPrefix: 'iucn' });

  const renderStatusBall = (cat: string) => {
    const suffix = cat === iucn ? ' active' : '';
    return (
      <div
        key={`iucn-ball-${cat}`}
        className={`status-ball ${cat}${suffix}`}
        title={t(cat)}
      >
        <div className="ball-label">{cat}</div>
      </div>
    )
  }

  return (
    <div className="conservation-status-wrapper">
      <div className="conservation-status-container">
        <div>{t(iucn)}</div>
        <div className="descriptor-row">
          <div className="dash first">
            <div className="ex">{t('EX')}</div>
            <div className="symbol"><VerticalDash /></div>
          </div>
          <div className="bracket">
            <div className="threatened">{t('threatened')}</div>
            <ThreatenedGroupBracket />
          </div>
          <div className="dash last">
            <div className="lc">{t('LC')}</div>
            <div className="symbol"><VerticalDash /></div>
          </div>
        </div>
        <div className="ball-row">
          {Object.keys(IUCNCategory).map((cat) => renderStatusBall(cat))}
        </div>
      </div>
    </div>
  );
};

export default SpeciesContainer;
