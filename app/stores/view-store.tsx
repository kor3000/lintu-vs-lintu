// Store active data view

export type ViewType = 'overview' | 'images' | 'sizes';

type Observer = {
  update: (view: ViewType) => void
};


class ViewStore {
  observers: Observer[];
  view: ViewType;

  constructor() {
    this.observers = [];
    this.view = 'overview';
  }

  addObserver(observer: Observer) {
    this.observers.push(observer);
  }

  removeObserver(observer: Observer) {
    this.observers = this.observers.filter(obs => obs !== observer);
  }

  setView(view: ViewType) {
    if (view === this.view) return;

    this.view = view;
    this.observers.forEach(obs => obs.update(this.view));
  }
}

const viewStore = new ViewStore();

export default viewStore;
