import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import HomeIcon from '@mui/icons-material/Home';
import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';
import BarChartIcon from '@mui/icons-material/BarChart';
import LibraryBooksOutlinedIcon from '@mui/icons-material/LibraryBooksOutlined';
import LibraryBooksIcon from '@mui/icons-material/LibraryBooks';
import LocalFireDepartmentOutlinedIcon from '@mui/icons-material/LocalFireDepartmentOutlined';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import SettingsIcon from '@mui/icons-material/Settings';
import type { SvgIconComponent } from '@mui/icons-material';

export interface NavItem {
    id: string;
    label: string;
    Outlined: SvgIconComponent;
    Filled: SvgIconComponent;
}

export const NAV_ITEMS: NavItem[] = [
    { id: 'today', label: '오늘', Outlined: HomeOutlinedIcon, Filled: HomeIcon },
    { id: 'history', label: '기록', Outlined: BarChartOutlinedIcon, Filled: BarChartIcon },
    { id: 'library', label: '라이브러리', Outlined: LibraryBooksOutlinedIcon, Filled: LibraryBooksIcon },
    { id: 'burnfat', label: 'BurnFat', Outlined: LocalFireDepartmentOutlinedIcon, Filled: LocalFireDepartmentIcon },
    { id: 'preferences', label: '설정', Outlined: SettingsOutlinedIcon, Filled: SettingsIcon },
];
