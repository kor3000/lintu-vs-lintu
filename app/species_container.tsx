'use client'

import Image from "next/image";
import React, { useEffect, useState, useReducer, useRef } from "react";
import { createPortal } from 'react-dom';
import Carousel from 'react-bootstrap/Carousel';
import Button from 'react-bootstrap/Button';
import ButtonGroup from 'react-bootstrap/ButtonGroup';
import { useT } from 'next-i18next/client';
import { IUCNCategory } from "../generated/prisma/enums"
import { getSpeciesByIds, type SpeciesDetails } from "./actions";
import { /*SizeData,*/ SpeciesActionKind, SpeciesAction } from "./common/types";
import { MaterialSymbolsClose, VerticalDash, ThreatenedGroupBracket } from "./common/icons"
import languageStore from "./stores/language-store";
import speciesStore from "./stores/species-store";
import viewStore, { type ViewType } from "./stores/view-store";

type DatabaseSpecies = Awaited<ReturnType<typeof getSpeciesByIds>>[number];
type SpeciesStateAction =
  | { type: "add"; species: DatabaseSpecies; }
  | { type: "remove"; id: number; }
  | { type: "replace"; speciesArray: DatabaseSpecies[]; };

type ImageCarouselTarget = {
  speciesId: number;
  imageIdx: number;
};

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

const parseLicenseUrl = (licenseName: string, licenseUrl: string, imgUrl: string) => {
  if (licenseName !== 'CC_WIKIMEDIA') return licenseUrl;

  const fileName = imgUrl.split('/').pop() || '';

  return licenseUrl.replace('%FILENAME%', fileName);
};

const SpeciesContainer = () => {
  const [speciesState, dispatch] = useReducer(speciesReducer, []);
  const [nameLang, setNameLang] = useState<string>(languageStore.nameLang);
  const prevNameLang = useRef<string>(languageStore.nameLang);
  const [lastAction, setLastAction] = useState<SpeciesAction | null>(speciesStore.lastAction);
  const [activeView, setActiveView] = useState<ViewType>(viewStore.view);
  const [carouselTarget, setCarouselTarget] = useState<ImageCarouselTarget | null>(null);
  const { t } = useT();

  useEffect(() => {
    const nameLangObserver = {
      update: (lang: string) => { setNameLang(lang); }
    };
    const lastActionObserver = {
      update: (action: SpeciesAction)  => { setLastAction(action); }
    };
    const viewObserver = {
      update: (view: ViewType) => { setActiveView(view) }
    };

    languageStore.addObserver(nameLangObserver);
    speciesStore.addObserver(lastActionObserver);
    viewStore.addObserver(viewObserver);

    return () => {
      languageStore.removeObserver(nameLangObserver);
      speciesStore.removeObserver(lastActionObserver);
      viewStore.removeObserver(viewObserver);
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

  const renderOverview = (s: SpeciesDetails, name: string, nameBrackets: string) => {
    /*const size = s.size as {
        length?: SizeData;
        wingspan?: SizeData;
        weight?: SizeData;
      };*/
    return (
      <>
        {s.images[0]?.url && (
          <div className="species-image">
            <a
              href={parseLicenseUrl(s.images[0].license.name, s.images[0].license.url, s.images[0].url)}
              target="_blank"
              rel="noopener noreferrer"
              title={`${s.images[0].attribution}. ${t('click_to_view_license')}`}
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
      </>
    );
  };

  const renderImages = (s: SpeciesDetails, name: string, nameBrackets: string) => {
    if (s.images.length === 0) {
      return <div className="species-content">{t('no_images')}</div>;
    }

    return <>
      {s.images.map((img, i) => {
        return (
          <div key={`img-wrapper-${i}`}>
            <div className="species-image img-preview">
              <Image
                src={img.url}
                alt={`${name} ${nameBrackets}`}
                title={t('click_to_enlarge')}
                fill
                style={{ objectFit: "cover", objectPosition: "center" }}
                sizes="35vw"
                onClick={() => setCarouselTarget({ speciesId: s.id, imageIdx: i })}
              />
            </div>
            <div className="species-content">
              {img.attribution}{'. '}
              <a
                href={parseLicenseUrl(img.license.name, img.license.url, img.url)}
                target="_blank"
                rel="noopener noreferrer"
              >{t('view_license')}</a>
              </div>
          </div>
        )
      })}
    </>;
  };

  const renderSpecies = () => {
    return speciesState.map((s) => {
      const key = `bird-${s.id}`;
      const nameLatin = s.scientificName;
      const nameCommon = s.names[0]?.name;
      const name = nameCommon ?? nameLatin;
      const nameBrackets = nameCommon ? `(${nameLatin})` : '';
      const content = activeView === 'images'
        ? renderImages(s, name, nameBrackets)
        : renderOverview(s, name, nameBrackets)

      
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
          {content}
        </div>
      );
    });
  };

  const renderImageCrousel = () => {
    if (!carouselTarget) return null;

    const s= speciesState.find((s) => s.id === carouselTarget.speciesId);
    if (!s || !s.images.length) return null;

    return (
      createPortal(
        <ImageCarousel
          speciesArray={speciesState}
          id={carouselTarget.speciesId}
          imageIdx={carouselTarget.imageIdx}
          closeCarousel={() => setCarouselTarget(null)}
        />,
        document.body
      )
    );
  };

  const renderSizes = () => (
    <div className="species-container">
      <div className="species-subheader">🚧 Under construction 🚧</div>
      <div className="species-content">To be added later...</div>
    </div>
  );

  const renderView = () => {
    switch (activeView) {
      case 'sizes':
        return renderSizes();
      default:
        return renderSpecies();
    }
  };

  return (
    <div className="scrollable-area">
      {renderImageCrousel()}
      <div className="data-container">
        {renderView()}
      </div>
    </div>
  );
};

const ImageCarousel = (
  { speciesArray, id, imageIdx, closeCarousel } :
  {
    speciesArray: SpeciesDetails[],
    id: number,
    imageIdx: number,
    closeCarousel: () => void
  }
) => {
  const [activeImages, setActiveImages] = useState<{ [key: number]: number }>({ [id]: imageIdx });
  const [species, setSpecies] = useState<SpeciesDetails|undefined>(speciesArray.find((s) => s.id === id));
  const { t } = useT();
  const name = species?.names[0]?.name
    ? `${species.names[0].name} (${species.scientificName})`
    : species?.scientificName;
  const speciesWithImgs = speciesArray.filter((s) => s.images.length > 0);
  const canChangeSpecies = speciesWithImgs.length > 1;

  const handleSelect = (i: number) => {
    if (!species) return;

    setActiveImages({ ...activeImages, [species.id]: i });
  };

  const handleChangeSpecies = (change: number) => {
    const sId = species?.id || id;
    const idx = speciesArray.findIndex((s) => s.id === sId);
    const newIdx = idx + change;
    const lastIdx = speciesWithImgs.length - 1;

    if (newIdx > lastIdx) {
      setSpecies(speciesWithImgs[0]);
    } else if (newIdx < 0) {
      setSpecies(speciesWithImgs[lastIdx]);
    } else {
      setSpecies(speciesWithImgs[newIdx]);
    }
  };

  return (
    <div
      className="image-carousel-overlay"
      onClick={closeCarousel}
    >
      {species &&
        <Carousel
          activeIndex={activeImages[species.id] || 0}
          interval={null}
          controls={species.images.length > 1}
          onSelect={handleSelect}
          onClick={(e: React.MouseEvent<HTMLElement, MouseEvent>) => { e.stopPropagation(); }}
        >
          {species.images.map((img, i) => (
            <Carousel.Item key={`carousel-slide-${i}`}>
              <div className="carousel-image-wrapper">
                <div className="species-image carousel-img">
                  <Image
                    src={img.url}
                    alt={species.scientificName}
                    title={`${species.scientificName}. ${img.attribution}`}
                    fill
                    style={{ objectFit: "contain", objectPosition: "center" }}
                    sizes="35vw"
                  />
                </div>
              </div>
              <Carousel.Caption>
                <h3>{name}</h3>
                <p>{img.attribution}</p>
              </Carousel.Caption>
            </Carousel.Item>
          ))}
        </Carousel>
      }
      <div
        className="carousel-control-wrapper"
        onClick={(e: React.MouseEvent<HTMLElement, MouseEvent>) => { e.stopPropagation(); }}
      >
        <ButtonGroup aria-label="Control image carousel">
          {canChangeSpecies &&
            <Button variant="primary" onClick={() => handleChangeSpecies(-1)} title={t('prev_species')}>
              ≪
            </Button>
          }
          <Button variant="primary" onClick={closeCarousel} title={t('close')}>
            {t('close')}
          </Button>
          {canChangeSpecies &&
            <Button variant="primary" onClick={() => handleChangeSpecies(+1)} title={t('next_species')}>
              ≫
            </Button>
          }
        </ButtonGroup>
      </div>
    </div>
  );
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
