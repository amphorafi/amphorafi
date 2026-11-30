import CreateForm from './CreateForm';

export const metadata = { title: 'Create a basket | Amphora' };

export default function CreatePage() {
  return (
    <>
      <div className="ph">
        <div>
          <span className="eyebrow">Create</span>
          <h1>Lay out a <em>basket.</em></h1>
        </div>
        <p>Name it, pick a shape and set the weights. The vessel on the right fills as you go, one band per position.</p>
      </div>
      <CreateForm />
    </>
  );
}
