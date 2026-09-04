<?php
declare(strict_types=1);

namespace GLG\Hostgator;

final class ThemeStylesheet
{
    private const LIGHT_TEXT = '#fffaf2';
    private const DARK_TEXT = '#130f0c';
    private const DATA_URL_LIMIT = 700000;

    /** @return array<string,mixed> */
    private static function defaultTheme(): array
    {
        return [
            'accent' => '#6200ee',
            'accentAlt' => '#03dac6',
            'background' => '#121212',
            'backgroundImage' => '',
            'contrast' => 'balanced',
            'surface' => [
                'wallpaperVisibility' => 56,
                'surfaceVisibility' => 42,
                'strongScrim' => 84,
                'mediumScrim' => 58,
                'borderRadius' => 22,
                'borderWidth' => 1,
                'adminBorderWidth' => 1,
                'blurStrength' => 14,
            ],
            'decorativeShapes' => [
                'preset' => 'radiance',
                'primaryColor' => '#ff5c35',
                'secondaryColor' => '#36e6d1',
                'intensity' => 72,
                'useThemePalette' => true,
                'animated' => true,
                'angle' => 'bottom-center',
            ],
            'favicon' => [
                'shape' => 'circle',
                'figure' => 'classic-strings',
                'colorScheme' => 'theme-field',
                'fontStyle' => 'modern',
                'showLetters' => true,
            ],
            'light' => [
                'accent' => '#6200ee',
                'accentAlt' => '#018786',
                'background' => '#ffffff',
                'backgroundImage' => '',
                'contrast' => 'editorial',
            ],
        ];
    }

    public static function render(mixed $value): string
    {
        $stored = self::normalizeTheme($value);
        $dark = self::normalizePalette($stored, self::defaultTheme(), 'dark');
        $light = self::normalizePalette($stored['light'], self::defaultTheme()['light'], 'light');
        $surface = $stored['surface'];
        $shapes = $stored['decorativeShapes'];
        $favicon = $stored['favicon'];
        $properties = [
            '--dark-accent' => $dark['accent'],
            '--dark-accent-alt' => $dark['accentAlt'],
            '--dark-background' => $dark['background'],
            '--dark-foreground' => $dark['foreground'],
            '--dark-muted' => $dark['muted'],
            '--dark-line' => $dark['line'],
            '--dark-panel' => $dark['panel'],
            '--dark-panel-strong' => $dark['panelStrong'],
            '--dark-ink' => $dark['ink'],
            '--light-accent' => $light['accent'],
            '--light-accent-alt' => $light['accentAlt'],
            '--light-background' => $light['background'],
            '--light-foreground' => $light['foreground'],
            '--light-muted' => $light['muted'],
            '--light-line' => $light['line'],
            '--light-panel' => $light['panel'],
            '--light-panel-strong' => $light['panelStrong'],
            '--light-ink' => $light['ink'],
            '--theme-wallpaper-dark' => self::cssUrl((string) $stored['backgroundImage']),
            '--theme-wallpaper-light' => self::cssUrl((string) $stored['light']['backgroundImage']),
            '--theme-wallpaper-opacity' => self::number((float) $surface['wallpaperVisibility'] / 100),
            '--theme-surface-visibility' => self::number((float) $surface['surfaceVisibility']) . '%',
            '--theme-strong-scrim' => self::number((float) $surface['strongScrim']) . '%',
            '--theme-medium-scrim' => self::number((float) $surface['mediumScrim']) . '%',
            '--theme-border-radius' => self::number((float) $surface['borderRadius']) . 'px',
            '--theme-border-width' => self::number((float) $surface['borderWidth']) . 'px',
            '--theme-blur-strength' => self::number((float) $surface['blurStrength']) . 'px',
            '--shape-primary' => $shapes['primaryColor'],
            '--shape-secondary' => $shapes['secondaryColor'],
            '--shape-opacity' => self::number((float) $shapes['intensity'] / 100),
            '--shape-theme-palette' => $shapes['useThemePalette'] === false ? '0' : '1',
            '--shape-animated' => $shapes['animated'] === false ? '0' : '1',
            '--shape-preset' => $shapes['preset'],
            '--shape-angle' => $shapes['angle'],
            '--favicon-shape' => $favicon['shape'],
            '--favicon-figure' => $favicon['figure'],
            '--favicon-color-scheme' => $favicon['colorScheme'],
            '--favicon-font-style' => $favicon['fontStyle'],
            '--favicon-show-letters' => $favicon['showLetters'] === false ? '0' : '1',
        ];

        $declarations = [];
        foreach ($properties as $property => $propertyValue) {
            $declarations[] = "  {$property}: {$propertyValue};";
        }
        return "/* Generated from the saved, validated site theme. */\nhtml:root {\n" . implode("\n", $declarations) . "\n}\n";
    }

    /** @return array<string,mixed> */
    private static function normalizeTheme(mixed $value): array
    {
        $default = self::defaultTheme();
        $theme = is_array($value) ? $value : [];
        return self::normalizePaletteForStorage($theme, $default) + [
            'surface' => self::normalizeSurface($theme['surface'] ?? null, $default['surface']),
            'decorativeShapes' => self::normalizeShapes($theme['decorativeShapes'] ?? null, $default['decorativeShapes']),
            'favicon' => self::normalizeFavicon($theme['favicon'] ?? null, $default['favicon']),
            'light' => self::normalizePaletteForStorage($theme['light'] ?? null, $default['light']),
        ];
    }

    /** @param array<string,mixed> $fallback @return array<string,mixed> */
    private static function normalizePaletteForStorage(mixed $value, array $fallback): array
    {
        $palette = is_array($value) ? $value : [];
        $contrast = is_string($palette['contrast'] ?? null) ? $palette['contrast'] : '';
        if (!in_array($contrast, ['soft', 'balanced', 'high', 'editorial'], true)) {
            $contrast = (string) $fallback['contrast'];
        }
        return [
            'accent' => self::hex($palette['accent'] ?? null, (string) $fallback['accent']),
            'accentAlt' => self::hex($palette['accentAlt'] ?? null, (string) $fallback['accentAlt']),
            'background' => self::hex($palette['background'] ?? null, (string) $fallback['background']),
            'backgroundImage' => self::wallpaper($palette['backgroundImage'] ?? null),
            'contrast' => $contrast,
        ];
    }

    /** @param array<string,mixed> $fallback @return array<string,mixed> */
    private static function normalizeSurface(mixed $value, array $fallback): array
    {
        $surface = is_array($value) ? $value : [];
        return [
            'wallpaperVisibility' => self::numeric($surface['wallpaperVisibility'] ?? null, (float) $fallback['wallpaperVisibility'], 0, 100),
            'surfaceVisibility' => self::numeric($surface['surfaceVisibility'] ?? null, (float) $fallback['surfaceVisibility'], 0, 100),
            'strongScrim' => self::numeric($surface['strongScrim'] ?? null, (float) $fallback['strongScrim'], 0, 100),
            'mediumScrim' => self::numeric($surface['mediumScrim'] ?? null, (float) $fallback['mediumScrim'], 0, 100),
            'borderRadius' => self::numeric($surface['borderRadius'] ?? null, (float) $fallback['borderRadius'], 0, 40),
            'borderWidth' => self::numeric($surface['borderWidth'] ?? null, (float) $fallback['borderWidth'], 0, 6),
            'adminBorderWidth' => self::numeric($surface['adminBorderWidth'] ?? null, (float) $fallback['adminBorderWidth'], 0, 6),
            'blurStrength' => self::numeric($surface['blurStrength'] ?? null, (float) $fallback['blurStrength'], 0, 40),
        ];
    }

    /** @param array<string,mixed> $fallback @return array<string,mixed> */
    private static function normalizeShapes(mixed $value, array $fallback): array
    {
        $shapes = is_array($value) ? $value : [];
        $preset = is_string($shapes['preset'] ?? null) ? $shapes['preset'] : '';
        $legacyPresets = ['natural' => 'silk', 'cadence' => 'strata', 'harmonics' => 'strata', 'orbit' => 'silk'];
        if (!in_array($preset, ['fretwork', 'radiance', 'refraction', 'strata', 'silk', 'polyphony', 'tremolo', 'virtuoso'], true)) {
            $preset = $legacyPresets[$preset] ?? (string) $fallback['preset'];
        }
        $angle = is_string($shapes['angle'] ?? null) ? $shapes['angle'] : '';
        if (!in_array($angle, ['bottom-center', 'bottom-left', 'bottom-right', 'top-center', 'top-left', 'top-right'], true)) {
            $angle = (string) $fallback['angle'];
        }
        return [
            'preset' => $preset,
            'primaryColor' => self::hex($shapes['primaryColor'] ?? null, (string) $fallback['primaryColor']),
            'secondaryColor' => self::hex($shapes['secondaryColor'] ?? null, (string) $fallback['secondaryColor']),
            'intensity' => self::numeric($shapes['intensity'] ?? null, (float) $fallback['intensity'], 0, 100),
            'useThemePalette' => is_bool($shapes['useThemePalette'] ?? null)
                ? $shapes['useThemePalette']
                : (bool) $fallback['useThemePalette'],
            'animated' => is_bool($shapes['animated'] ?? null) ? $shapes['animated'] : true,
            'angle' => $angle,
        ];
    }

    /** @param array<string,mixed> $fallback @return array{shape:string,figure:string,colorScheme:string,fontStyle:string,showLetters:bool} */
    private static function normalizeFavicon(mixed $value, array $fallback): array
    {
        $favicon = is_array($value) ? $value : [];
        $shape = is_string($favicon['shape'] ?? null) ? $favicon['shape'] : '';
        $figure = is_string($favicon['figure'] ?? null) ? $favicon['figure'] : '';
        $colorScheme = is_string($favicon['colorScheme'] ?? null) ? $favicon['colorScheme'] : '';
        $fontStyle = is_string($favicon['fontStyle'] ?? null) ? $favicon['fontStyle'] : '';

        return [
            'shape' => in_array($shape, ['circle', 'rounded-square', 'square', 'guitar-pick'], true)
                ? $shape
                : (string) $fallback['shape'],
            'figure' => in_array($figure, ['classic-strings', 'soundhole', 'fretboard', 'bridge-strings'], true)
                ? $figure
                : (string) $fallback['figure'],
            'colorScheme' => in_array($colorScheme, ['theme-field', 'accent-hero', 'alternate-hero', 'dual-halo'], true)
                ? $colorScheme
                : (string) $fallback['colorScheme'],
            'fontStyle' => in_array($fontStyle, ['modern', 'stock', 'editorial', 'compact'], true)
                ? $fontStyle
                : (string) $fallback['fontStyle'],
            'showLetters' => is_bool($favicon['showLetters'] ?? null)
                ? $favicon['showLetters']
                : (bool) $fallback['showLetters'],
        ];
    }

    /** @param array<string,mixed> $fallback @return array<string,mixed> */
    private static function normalizePalette(mixed $value, array $fallback, string $mode): array
    {
        $raw = self::normalizePaletteForStorage($value, $fallback);
        $policy = self::policy((string) $raw['contrast']);
        $background = self::ensureContrast(
            (string) $raw['background'],
            $mode === 'light' ? self::DARK_TEXT : self::LIGHT_TEXT,
            $policy['text'],
            $mode === 'light' ? self::LIGHT_TEXT : self::DARK_TEXT,
        );
        $foreground = $mode === 'light' ? self::DARK_TEXT : self::LIGHT_TEXT;
        $strength = self::strength((string) $raw['contrast']);
        $muted = self::ensureContrast(
            self::mix($foreground, $background, $strength['mutedMix']),
            $background,
            $policy['muted'],
            $foreground,
        );
        $accent = self::repairAccent((string) $raw['accent'], $background, $policy);
        $accentAlt = self::repairAccent((string) $raw['accentAlt'], $background, $policy);
        return array_replace($raw, [
            'accent' => $accent,
            'accentAlt' => $accentAlt,
            'background' => $background,
            'foreground' => $foreground,
            'muted' => $muted,
            'line' => self::ensureContrast(self::mix($background, $foreground, 0.18), $background, $policy['line'], $foreground),
            'panel' => self::ensureContrast(self::mix($background, $foreground, $strength['panelMix']), $foreground, $policy['text'], $background),
            'panelStrong' => self::ensureContrast(self::mix($background, $foreground, $strength['strongMix']), $foreground, $policy['text'], $background),
            'ink' => self::readableText($accent),
        ]);
    }

    /** @return array{text:float,muted:float,accent:float,buttonText:float,line:float} */
    private static function policy(string $contrast): array
    {
        if ($contrast === 'balanced') return ['text' => 5.5, 'muted' => 5.5, 'accent' => 3.0, 'buttonText' => 5.5, 'line' => 3.0];
        if ($contrast === 'high') return ['text' => 7.0, 'muted' => 7.0, 'accent' => 4.5, 'buttonText' => 7.0, 'line' => 4.5];
        return ['text' => 4.5, 'muted' => 4.5, 'accent' => 3.0, 'buttonText' => 4.5, 'line' => 3.0];
    }

    /** @return array{mutedMix:float,panelMix:float,strongMix:float} */
    private static function strength(string $contrast): array
    {
        return match ($contrast) {
            'soft' => ['mutedMix' => 0.2, 'panelMix' => 0.07, 'strongMix' => 0.12],
            'high' => ['mutedMix' => 0.08, 'panelMix' => 0.14, 'strongMix' => 0.2],
            'editorial' => ['mutedMix' => 0.12, 'panelMix' => 0.11, 'strongMix' => 0.17],
            default => ['mutedMix' => 0.14, 'panelMix' => 0.1, 'strongMix' => 0.15],
        };
    }

    /** @param array{accent:float,buttonText:float} $policy */
    private static function repairAccent(string $raw, string $background, array $policy): string
    {
        for ($step = 0; $step <= 40; $step++) {
            $amount = $step / 40;
            foreach ([self::LIGHT_TEXT, self::DARK_TEXT] as $target) {
                $candidate = self::mix($raw, $target, $amount);
                if (self::ratio($candidate, $background) >= $policy['accent']
                    && self::ratio(self::readableText($candidate), $candidate) >= $policy['buttonText']) {
                    return $candidate;
                }
            }
        }
        return self::readableText($background);
    }

    private static function ensureContrast(string $color, string $background, float $minimum, string $target): string
    {
        $candidate = $color;
        for ($index = 0; $index <= 24; $index++) {
            if (self::ratio($candidate, $background) >= $minimum) return $candidate;
            $candidate = self::mix($candidate, $target, 0.16);
        }
        return $target;
    }

    private static function readableText(string $background): string
    {
        return self::ratio(self::LIGHT_TEXT, $background) >= self::ratio(self::DARK_TEXT, $background)
            ? self::LIGHT_TEXT
            : self::DARK_TEXT;
    }

    private static function ratio(string $first, string $second): float
    {
        $lighter = max(self::luminance($first), self::luminance($second));
        $darker = min(self::luminance($first), self::luminance($second));
        return ($lighter + 0.05) / ($darker + 0.05);
    }

    private static function luminance(string $color): float
    {
        [$r, $g, $b] = self::rgb($color);
        $channel = static function (float $value): float {
            $normalized = $value / 255;
            return $normalized <= 0.03928
                ? $normalized / 12.92
                : (($normalized + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * $channel($r) + 0.7152 * $channel($g) + 0.0722 * $channel($b);
    }

    private static function mix(string $first, string $second, float $amount): string
    {
        [$fr, $fg, $fb] = self::rgb($first);
        [$tr, $tg, $tb] = self::rgb($second);
        $amount = max(0, min(1, $amount));
        return sprintf('#%02x%02x%02x',
            self::jsRound($fr + ($tr - $fr) * $amount),
            self::jsRound($fg + ($tg - $fg) * $amount),
            self::jsRound($fb + ($tb - $fb) * $amount),
        );
    }

    /** @return array{int,int,int} */
    private static function rgb(string $color): array
    {
        $number = hexdec(substr(self::hex($color, '#121212'), 1));
        return [($number >> 16) & 255, ($number >> 8) & 255, $number & 255];
    }

    private static function jsRound(float $value): int
    {
        return (int) floor(max(0, min(255, $value)) + 0.5);
    }

    private static function hex(mixed $value, string $fallback): string
    {
        $raw = ltrim(strtolower(trim((string) ($value ?? ''))), '#');
        if (strlen($raw) === 3) $raw = implode('', array_map(static fn(string $char): string => $char . $char, str_split($raw)));
        return preg_match('/^[0-9a-f]{6}$/', $raw) === 1 ? '#' . $raw : $fallback;
    }

    private static function wallpaper(mixed $value): string
    {
        $raw = trim((string) ($value ?? ''));
        if ($raw === '') return '';
        if (str_starts_with($raw, '/')
            && !str_starts_with($raw, '//')
            && preg_match('/[\x00-\x1F\x7F]/', $raw) !== 1) return $raw;
        if (preg_match('/^https:\/\/\S+$/i', $raw) === 1) return $raw;
        if (strlen($raw) <= self::DATA_URL_LIMIT
            && preg_match('/^data:image\/(?:avif|jpeg|jpg|png|webp);base64,[0-9a-z+\/=]+$/i', $raw) === 1) return $raw;
        return '';
    }

    private static function cssUrl(string $value): string
    {
        if ($value === '') return 'none';
        return 'url("' . str_replace(['\\', '"'], ['\\\\', '\\"'], $value) . '")';
    }

    private static function numeric(mixed $value, float $fallback, float $minimum, float $maximum): float
    {
        $number = is_numeric($value) ? (float) $value : $fallback;
        return max($minimum, min($maximum, $number));
    }

    private static function number(float $value): string
    {
        if (abs($value - round($value)) < 0.000000001) return (string) (int) round($value);
        return rtrim(rtrim(sprintf('%.12F', $value), '0'), '.');
    }
}
