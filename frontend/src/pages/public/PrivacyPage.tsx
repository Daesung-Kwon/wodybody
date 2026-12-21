import LegalLayout from './LegalLayout';
import { PRIVACY_DRAFT_NOTICE, PRIVACY_SECTIONS } from '../../content/legal/privacy';

export default function PrivacyPage() {
    return (
        <LegalLayout
            title="개인정보처리방침"
            notice={PRIVACY_DRAFT_NOTICE}
            sections={PRIVACY_SECTIONS}
        />
    );
}
