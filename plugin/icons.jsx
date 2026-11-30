import React, {useContext} from 'react';
import IconAlertCircle from '@tabler/icons-react-native/IconAlertCircle';
import IconAlertCircleFilled from '@tabler/icons-react-native/IconAlertCircleFilled';
import IconAlertSquareFilled from '@tabler/icons-react-native/IconAlertSquareFilled';
import IconAlertTriangle from '@tabler/icons-react-native/IconAlertTriangle';
import IconAlignCenter from '@tabler/icons-react-native/IconAlignCenter';
import IconAlignJustified from '@tabler/icons-react-native/IconAlignLeftJustified';
import IconAlignLeft from '@tabler/icons-react-native/IconAlignLeft';
import IconAlignRight from '@tabler/icons-react-native/IconAlignRight';
import IconAntennaBars1 from '@tabler/icons-react-native/IconAntennaBars1';
import IconAntennaBars5 from '@tabler/icons-react-native/IconAntennaBars5';
import IconArchive from '@tabler/icons-react-native/IconArchive';
import IconArrowBackUp from '@tabler/icons-react-native/IconArrowBackUp';
import IconArrowDown from '@tabler/icons-react-native/IconArrowDown';
import IconArrowDownLeft from '@tabler/icons-react-native/IconArrowDownLeft';
import IconArrowForwardUp from '@tabler/icons-react-native/IconArrowForwardUp';
import IconArrowLeft from '@tabler/icons-react-native/IconArrowLeft';
import IconArrowRight from '@tabler/icons-react-native/IconArrowRight';
import IconArrowUp from '@tabler/icons-react-native/IconArrowUp';
import IconArrowUpRight from '@tabler/icons-react-native/IconArrowUpRight';
import IconArrowsShuffle from '@tabler/icons-react-native/IconArrowsShuffle';
import IconArrowsSort from '@tabler/icons-react-native/IconArrowsSort';
import IconAt from '@tabler/icons-react-native/IconAt';
import IconBell from '@tabler/icons-react-native/IconBell';
import IconBellOff from '@tabler/icons-react-native/IconBellOff';
import IconBold from '@tabler/icons-react-native/IconBold';
import IconBookmark from '@tabler/icons-react-native/IconBookmark';
import IconBookmarkFilled from '@tabler/icons-react-native/IconBookmarkFilled';
import IconBraces from '@tabler/icons-react-native/IconBraces';
import IconBuilding from '@tabler/icons-react-native/IconBuilding';
import IconCalendar from '@tabler/icons-react-native/IconCalendar';
import IconCast from '@tabler/icons-react-native/IconCast';
import IconChartLine from '@tabler/icons-react-native/IconChartLine';
import IconCheck from '@tabler/icons-react-native/IconCheck';
import IconChevronDown from '@tabler/icons-react-native/IconChevronDown';
import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';
import IconChevronRight from '@tabler/icons-react-native/IconChevronRight';
import IconChevronUp from '@tabler/icons-react-native/IconChevronUp';
import IconChevronsLeft from '@tabler/icons-react-native/IconChevronsLeft';
import IconChevronsRight from '@tabler/icons-react-native/IconChevronsRight';
import IconCircle from '@tabler/icons-react-native/IconCircle';
import IconCircleCheck from '@tabler/icons-react-native/IconCircleCheck';
import IconCircleCheckFilled from '@tabler/icons-react-native/IconCircleCheckFilled';
import IconCircleDotted from '@tabler/icons-react-native/IconCircleDotted';
import IconCircleFilled from '@tabler/icons-react-native/IconCircleFilled';
import IconCircleKeyFilled from '@tabler/icons-react-native/IconCircleKeyFilled';
import IconCircleMinus from '@tabler/icons-react-native/IconCircleMinus';
import IconCircleOff from '@tabler/icons-react-native/IconCircleOff';
import IconCirclePlus from '@tabler/icons-react-native/IconCirclePlus';
import IconCircleX from '@tabler/icons-react-native/IconCircleX';
import IconCircleXFilled from '@tabler/icons-react-native/IconCircleXFilled';
import IconClick from '@tabler/icons-react-native/IconClick';
import IconClock from '@tabler/icons-react-native/IconClock';
import IconClockStar from '@tabler/icons-react-native/IconClockStar';
import IconClockX from '@tabler/icons-react-native/IconClockX';
import IconCode from '@tabler/icons-react-native/IconCode';
import IconCoin from '@tabler/icons-react-native/IconCoin';
import IconCoins from '@tabler/icons-react-native/IconCoins';
import IconColumns2 from '@tabler/icons-react-native/IconColumns2';
import IconCopy from '@tabler/icons-react-native/IconCopy';
import IconCornerDownLeft from '@tabler/icons-react-native/IconCornerDownLeft';
import IconCornerUpLeft from '@tabler/icons-react-native/IconCornerUpLeft';
import IconDeviceDesktop from '@tabler/icons-react-native/IconDeviceDesktop';
import IconDeviceMobile from '@tabler/icons-react-native/IconDeviceMobile';
import IconDeviceSim from '@tabler/icons-react-native/IconDeviceSim';
import IconDots from '@tabler/icons-react-native/IconDots';
import IconDownload from '@tabler/icons-react-native/IconDownload';
import IconEdit from '@tabler/icons-react-native/IconEdit';
import IconExternalLink from '@tabler/icons-react-native/IconExternalLink';
import IconEye from '@tabler/icons-react-native/IconEye';
import IconEyeOff from '@tabler/icons-react-native/IconEyeOff';
import IconFaceIdError from '@tabler/icons-react-native/IconFaceIdError';
import IconFile from '@tabler/icons-react-native/IconFile';
import IconFilePlus from '@tabler/icons-react-native/IconFilePlus';
import IconFileTypePdf from '@tabler/icons-react-native/IconFileTypePdf';
import IconFileTypeTxt from '@tabler/icons-react-native/IconFileTypeTxt';
import IconFilter from '@tabler/icons-react-native/IconFilter';
import IconFlag2 from '@tabler/icons-react-native/IconFlag2';
import IconFlameFilled from '@tabler/icons-react-native/IconFlameFilled';
import IconGlobe from '@tabler/icons-react-native/IconGlobe';
import IconGripVertical from '@tabler/icons-react-native/IconGripVertical';
import IconHash from '@tabler/icons-react-native/IconHash';
import IconHelp from '@tabler/icons-react-native/IconHelp';
import IconHelpCircle from '@tabler/icons-react-native/IconHelpCircle';
import IconHelpSquare from '@tabler/icons-react-native/IconHelpSquare';
import IconHistory from '@tabler/icons-react-native/IconHistory';
import IconInbox from '@tabler/icons-react-native/IconInbox';
import IconIndentDecrease from '@tabler/icons-react-native/IconIndentDecrease';
import IconIndentIncrease from '@tabler/icons-react-native/IconIndentIncrease';
import IconInfoCircle from '@tabler/icons-react-native/IconInfoCircle';
import IconInfoSquareRounded from '@tabler/icons-react-native/IconInfoSquareRounded';
import IconItalic from '@tabler/icons-react-native/IconItalic';
import IconKey from '@tabler/icons-react-native/IconKey';
import IconLabel from '@tabler/icons-react-native/IconLabel';
import IconLanguage from '@tabler/icons-react-native/IconLanguage';
import IconLayout2 from '@tabler/icons-react-native/IconLayout2';
import IconLetterZ from '@tabler/icons-react-native/IconLetterZ';
import IconLink from '@tabler/icons-react-native/IconLink';
import IconList from '@tabler/icons-react-native/IconList';
import IconListDetails from '@tabler/icons-react-native/IconListDetails';
import IconListNumbers from '@tabler/icons-react-native/IconListNumbers';
import IconLoader from '@tabler/icons-react-native/IconLoader';
import IconLoader2 from '@tabler/icons-react-native/IconLoader2';
import IconLock from '@tabler/icons-react-native/IconLock';
import IconLockOpen from '@tabler/icons-react-native/IconLockOpen';
import IconLockSquareRounded from '@tabler/icons-react-native/IconLockSquareRounded';
import IconLogout from '@tabler/icons-react-native/IconLogout';
import IconMail from '@tabler/icons-react-native/IconMail';
import IconMapPin from '@tabler/icons-react-native/IconMapPin';
import IconMaximize from '@tabler/icons-react-native/IconMaximize';
import IconMenu2 from '@tabler/icons-react-native/IconMenu2';
import IconMessage from '@tabler/icons-react-native/IconMessage';
import IconMessage2 from '@tabler/icons-react-native/IconMessage2';
import IconMessage2Up from '@tabler/icons-react-native/IconMessage2Up';
import IconMessageBolt from '@tabler/icons-react-native/IconMessageBolt';
import IconMessageChatbot from '@tabler/icons-react-native/IconMessageChatbot';
import IconMessageChatbotFilled from '@tabler/icons-react-native/IconMessageChatbotFilled';
import IconMessageDots from '@tabler/icons-react-native/IconMessageDots';
import IconMessagePlus from '@tabler/icons-react-native/IconMessagePlus';
import IconMessageX from '@tabler/icons-react-native/IconMessageX';
import IconMicrophone from '@tabler/icons-react-native/IconMicrophone';
import IconMicrophoneOff from '@tabler/icons-react-native/IconMicrophoneOff';
import IconMinus from '@tabler/icons-react-native/IconMinus';
import IconMoodEmpty from '@tabler/icons-react-native/IconMoodEmpty';
import IconMoodSmile from '@tabler/icons-react-native/IconMoodSmile';
import IconMoon from '@tabler/icons-react-native/IconMoon';
import IconNotes from '@tabler/icons-react-native/IconNotes';
import IconPackage from '@tabler/icons-react-native/IconPackage';
import IconPaperclip from '@tabler/icons-react-native/IconPaperclip';
import IconPencil from '@tabler/icons-react-native/IconPencil';
import IconPhone from '@tabler/icons-react-native/IconPhone';
import IconPhoneCall from '@tabler/icons-react-native/IconPhoneCall';
import IconPhoneIncoming from '@tabler/icons-react-native/IconPhoneIncoming';
import IconPhoneOff from '@tabler/icons-react-native/IconPhoneOff';
import IconPhoneOutgoing from '@tabler/icons-react-native/IconPhoneOutgoing';
import IconPhoneX from '@tabler/icons-react-native/IconPhoneX';
import IconPhoto from '@tabler/icons-react-native/IconPhoto';
import IconPlayerPause from '@tabler/icons-react-native/IconPlayerPause';
import IconPlayerPlay from '@tabler/icons-react-native/IconPlayerPlay';
import IconPlayerPlayFilled from '@tabler/icons-react-native/IconPlayerPlayFilled';
import IconPlus from '@tabler/icons-react-native/IconPlus';
import IconQrcode from '@tabler/icons-react-native/IconQrcode';
import IconQuote from '@tabler/icons-react-native/IconQuote';
import IconRefresh from '@tabler/icons-react-native/IconRefresh';
import IconSearch from '@tabler/icons-react-native/IconSearch';
import IconSearchOff from '@tabler/icons-react-native/IconSearchOff';
import IconSend from '@tabler/icons-react-native/IconSend';
import IconSendFilled from '@tabler/icons-react-native/IconSendFilled';
import IconSettings from '@tabler/icons-react-native/IconSettings';
import IconShare3 from '@tabler/icons-react-native/IconShare3';
import IconShield from '@tabler/icons-react-native/IconShield';
import IconShoppingCart from '@tabler/icons-react-native/IconShoppingCart';
import IconSparkles from '@tabler/icons-react-native/IconSparkles';
import IconSquareX from '@tabler/icons-react-native/IconSquareX';
import IconStar from '@tabler/icons-react-native/IconStar';
import IconStarFilled from '@tabler/icons-react-native/IconStarFilled';
import IconStrikethrough from '@tabler/icons-react-native/IconStrikethrough';
import IconTag from '@tabler/icons-react-native/IconTag';
import IconTags from '@tabler/icons-react-native/IconTags';
import IconTextCaption from '@tabler/icons-react-native/IconTextCaption';
import IconThumbUp from '@tabler/icons-react-native/IconThumbUp';
import IconThumbUpFilled from '@tabler/icons-react-native/IconThumbUpFilled';
import IconTool from '@tabler/icons-react-native/IconTool';
import IconTrash from '@tabler/icons-react-native/IconTrash';
import IconUnderline from '@tabler/icons-react-native/IconUnderline';
import IconUpload from '@tabler/icons-react-native/IconUpload';
import IconUser from '@tabler/icons-react-native/IconUser';
import IconUserCheck from '@tabler/icons-react-native/IconUserCheck';
import IconUserCircle from '@tabler/icons-react-native/IconUserCircle';
import IconUserPlus from '@tabler/icons-react-native/IconUserPlus';
import IconUsers from '@tabler/icons-react-native/IconUsers';
import IconUsersMinus from '@tabler/icons-react-native/IconUsersMinus';
import IconUsersPlus from '@tabler/icons-react-native/IconUsersPlus';
import IconVideo from '@tabler/icons-react-native/IconVideo';
import IconVolume2 from '@tabler/icons-react-native/IconVolume2';
import IconVolumeOff from '@tabler/icons-react-native/IconVolumeOff';
import IconWorld from '@tabler/icons-react-native/IconWorld';
import IconWriting from '@tabler/icons-react-native/IconWriting';
import IconX from '@tabler/icons-react-native/IconX';
import {Typography} from './runtime';

const glyphs = {
  'message-dots': IconMessageDots,
  'align-center': IconAlignCenter,
  'align-justified': IconAlignJustified,
  'align-left': IconAlignLeft,
  'align-right': IconAlignRight,
  'antenna-bars-1': IconAntennaBars1,
  'antenna-bars-5': IconAntennaBars5,
  archive: IconArchive,
  'arrow-back-up': IconArrowBackUp,
  'arrow-down': IconArrowDown,
  'arrow-down-left': IconArrowDownLeft,
  'arrow-forward-up': IconArrowForwardUp,
  'arrow-left': IconArrowLeft,
  'arrow-right': IconArrowRight,
  'arrow-up': IconArrowUp,
  'arrow-up-right': IconArrowUpRight,
  'arrows-shuffle': IconArrowsShuffle,
  'arrows-sort': IconArrowsSort,
  at: IconAt,
  'alert-circle': IconAlertCircle,
  'alert-circle-filled': IconAlertCircleFilled,
  'alert-square-filled': IconAlertSquareFilled,
  'alert-triangle': IconAlertTriangle,
  bell: IconBell,
  'bell-off': IconBellOff,
  bold: IconBold,
  bookmark: IconBookmark,
  'bookmark-filled': IconBookmarkFilled,
  braces: IconBraces,
  building: IconBuilding,
  calendar: IconCalendar,
  cast: IconCast,
  'chart-line': IconChartLine,
  check: IconCheck,
  'chevron-down': IconChevronDown,
  'chevron-left': IconChevronLeft,
  'chevron-right': IconChevronRight,
  'chevron-up': IconChevronUp,
  'chevrons-left': IconChevronsLeft,
  'chevrons-right': IconChevronsRight,
  circle: IconCircle,
  'circle-alert': IconAlertCircle,
  'circle-check': IconCircleCheck,
  'circle-check-filled': IconCircleCheckFilled,
  'circle-dotted': IconCircleDotted,
  'circle-filled': IconCircleFilled,
  'circle-key-filled': IconCircleKeyFilled,
  'circle-minus': IconCircleMinus,
  'circle-off': IconCircleOff,
  'circle-plus': IconCirclePlus,
  'circle-x': IconCircleX,
  'circle-x-filled': IconCircleXFilled,
  click: IconClick,
  clock: IconClock,
  'clock-star': IconClockStar,
  'clock-x': IconClockX,
  code: IconCode,
  coin: IconCoin,
  coins: IconCoins,
  'columns-2': IconColumns2,
  copy: IconCopy,
  'corner-down-left': IconCornerDownLeft,
  'corner-up-left': IconCornerUpLeft,
  'device-desktop': IconDeviceDesktop,
  'device-mobile': IconDeviceMobile,
  'device-sim': IconDeviceSim,
  dots: IconDots,
  download: IconDownload,
  edit: IconEdit,
  'external-link': IconExternalLink,
  eye: IconEye,
  'eye-off': IconEyeOff,
  'face-id-error': IconFaceIdError,
  file: IconFile,
  'file-plus': IconFilePlus,
  'file-type-pdf': IconFileTypePdf,
  'file-type-txt': IconFileTypeTxt,
  filter: IconFilter,
  'flag-2': IconFlag2,
  'flame-filled': IconFlameFilled,
  globe: IconGlobe,
  'grip-vertical': IconGripVertical,
  hash: IconHash,
  help: IconHelp,
  'help-circle': IconHelpCircle,
  'help-square': IconHelpSquare,
  history: IconHistory,
  inbox: IconInbox,
  'indent-decrease': IconIndentDecrease,
  'indent-increase': IconIndentIncrease,
  'info-circle': IconInfoCircle,
  'info-square-rounded': IconInfoSquareRounded,
  italic: IconItalic,
  key: IconKey,
  label: IconLabel,
  language: IconLanguage,
  'layout-2': IconLayout2,
  'letter-z': IconLetterZ,
  link: IconLink,
  list: IconList,
  'list-details': IconListDetails,
  'list-numbers': IconListNumbers,
  loader: IconLoader,
  'loader-2': IconLoader2,
  lock: IconLock,
  'lock-open': IconLockOpen,
  'lock-square-rounded': IconLockSquareRounded,
  logout: IconLogout,
  mail: IconMail,
  'map-pin': IconMapPin,
  maximize: IconMaximize,
  'menu-2': IconMenu2,
  message: IconMessage,
  'message-2': IconMessage2,
  'message-2-up': IconMessage2Up,
  'message-bolt': IconMessageBolt,
  'message-chatbot': IconMessageChatbot,
  'message-chatbot-filled': IconMessageChatbotFilled,
  'message-plus': IconMessagePlus,
  'message-x': IconMessageX,
  microphone: IconMicrophone,
  'microphone-off': IconMicrophoneOff,
  minus: IconMinus,
  'mood-empty': IconMoodEmpty,
  'mood-smile': IconMoodSmile,
  moon: IconMoon,
  notes: IconNotes,
  package: IconPackage,
  paperclip: IconPaperclip,
  pencil: IconPencil,
  phone: IconPhone,
  'phone-call': IconPhoneCall,
  'phone-incoming': IconPhoneIncoming,
  'phone-off': IconPhoneOff,
  'phone-outgoing': IconPhoneOutgoing,
  'phone-x': IconPhoneX,
  photo: IconPhoto,
  'player-pause': IconPlayerPause,
  'player-play': IconPlayerPlay,
  'player-play-filled': IconPlayerPlayFilled,
  plus: IconPlus,
  qrcode: IconQrcode,
  quote: IconQuote,
  refresh: IconRefresh,
  search: IconSearch,
  'search-off': IconSearchOff,
  send: IconSend,
  'send-filled': IconSendFilled,
  settings: IconSettings,
  'share-3': IconShare3,
  shield: IconShield,
  'shopping-cart': IconShoppingCart,
  'square-x': IconSquareX,
  star: IconStar,
  'star-filled': IconStarFilled,
  strikethrough: IconStrikethrough,
  tag: IconTag,
  tags: IconTags,
  'text-caption': IconTextCaption,
  'thumb-up': IconThumbUp,
  'thumb-up-filled': IconThumbUpFilled,
  tool: IconTool,
  trash: IconTrash,
  underline: IconUnderline,
  upload: IconUpload,
  user: IconUser,
  'user-check': IconUserCheck,
  'user-circle': IconUserCircle,
  'user-plus': IconUserPlus,
  users: IconUsers,
  'users-minus': IconUsersMinus,
  'users-plus': IconUsersPlus,
  video: IconVideo,
  'volume-2': IconVolume2,
  'volume-off': IconVolumeOff,
  world: IconWorld,
  writing: IconWriting,
  x: IconX,
  sparkles: IconSparkles,
  knowledgeWebsite: IconWorld,
};

function camelToKebabCase(name) {
  return name
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([a-z])([0-9])/g, '$1-$2')
    .toLowerCase();
}

function NativeIconGlyph({icon: Icon}) {
  const {color, fontSize} = useContext(Typography);
  return <Icon size={fontSize ?? 16} color={color} accessible={false}/>;
}

export function resolveNativeIcon(name) {
  const key = Object.hasOwn(glyphs, name) ? name : camelToKebabCase(name);
  if (!Object.hasOwn(glyphs, key)) return undefined;
  return <NativeIconGlyph icon={glyphs[key]}/>;
}
