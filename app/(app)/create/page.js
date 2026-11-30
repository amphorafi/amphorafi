import CreateForm from './CreateForm';

export const metadata = { title: 'Create a basket | Amphora' };

export default function CreatePage() {
  return (
    <>
      <div className="ph">
        <div>
          <span className="eyebrow mono">Create</span>
          <h1>Lay out a basket.</h1>
        </div>
        <p>Name it, pick a shape and set the weights. The mosaic on the right redraws as you go, one tile per percent.</p>
      </div>
      <CreateForm />
    </>
  );
}
