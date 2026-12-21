import LegalLayout from './LegalLayout';
import { TERMS_DRAFT_NOTICE, TERMS_SECTIONS } from '../../content/legal/terms';

export default function TermsPage() {
    return <LegalLayout title="이용약관" notice={TERMS_DRAFT_NOTICE} sections={TERMS_SECTIONS} />;
}
