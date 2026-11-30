import React, {useContext} from 'react';
import * as Tabler from '@tabler/icons-react-native';
import {Typography} from './runtime';

// Keep Astryx names that differ from the corresponding Tabler export.
const aliases = {
  'align-justified': 'IconAlignLeftJustified',
  'circle-alert': 'IconAlertCircle',
  'knowledge-website': 'IconWorld',
};

function resolveTablerIcon(name) {
  const slug = name
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/_/g, '-')
    .toLowerCase();
  const exportName = Object.hasOwn(aliases, slug) ? aliases[slug] : 'Icon' + slug.replace(
    /(^|-)([a-z0-9])/g, (_, separator, initial) => initial.toUpperCase(),
  );
  return Object.hasOwn(Tabler, exportName) ? Tabler[exportName] : undefined;
}

function NativeIconGlyph({icon: Icon}) {
  const {color, fontSize} = useContext(Typography);
  return <Icon size={fontSize ?? 16} color={color} accessible={false}/>;
}

export function resolveNativeIcon(name) {
  const Icon = resolveTablerIcon(name);
  return Icon ? <NativeIconGlyph icon={Icon}/> : undefined;
}
