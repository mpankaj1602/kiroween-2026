import { useNavigate } from 'react-router-dom';
import { COPY } from '../copy';
import { DisclaimerText } from '../components/Disclaimer';
import { Icon } from '../components/Frame/Icon';
import { Mark } from '../components/Frame/Mark';
import { PapelPicado } from '../components/Visual/PapelPicado';

/** The full disclaimer, public, in the owner look. "Back" returns to wherever the reader came from. */
export default function DisclaimerPage() {
  const navigate = useNavigate();
  return (
    <div className="owner-frame">
      <PapelPicado />
      <header className="mx-auto w-full max-w-[42rem] px-5 pt-3">
        <Mark size={20} />
      </header>
      <main id="main" className="mx-auto w-full max-w-[42rem] px-5 pb-10 pt-2">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
          className="mb-4 inline-flex min-h-11 cursor-pointer items-center gap-1 border-0 bg-transparent px-0 text-[15px] font-bold text-marigold"
        >
          <Icon name="chevronLeft" size={18} />
          {COPY.frame.back}
        </button>
        <DisclaimerText headingLevel={1} />
      </main>
    </div>
  );
}
