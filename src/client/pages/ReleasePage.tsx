import { useSearchParams } from 'react-router-dom';
import { ShareCollector } from '../components/Release/ShareCollector';
import { CalmShell } from '../components/Shell';

export default function ReleasePage() {
  const [params] = useSearchParams();
  return (
    <CalmShell>
      <ShareCollector token={params.get('token')} />
    </CalmShell>
  );
}
