// Store language used for bird species common names

type Observer = {
  update: (lang: string) => void
};

class LanguageStore {
  observers: Observer[];
  nameLang: string;

  constructor() {
    this.observers = [];
    this.nameLang = 'en';
  }

  addObserver(observer: Observer) {
    this.observers.push(observer);
  }

  removeObserver(observer: Observer) {
    this.observers = this.observers.filter(obs => obs !== observer);
  }

  setNameLang(lang: string) {
    if (lang === this.nameLang) return;

    this.nameLang = lang;
    this.observers.forEach(obs => obs.update(this.nameLang));
  }
}

const languageStore = new LanguageStore();

export default languageStore;
