<?php
declare(strict_types=1);

$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$host = $_SERVER['HTTP_HOST'] ?? 'localhost';
$base = rtrim($scheme . '://' . $host, '/');
// Arabic is served at the root, English under /en/ and German under /de/.
$languages = ['ar' => '', 'en' => '/en', 'de' => '/de'];
$defaultLanguage = 'ar';
$routes = ['/','/tools','/privacy','/contact','/editor','/merge-pdf','/split-pdf','/images-to-pdf','/pdf-to-images','/remove-pages','/extract-pages','/compress-pdf','/sign-pdf','/rotate-pdf','/page-numbers','/watermark-pdf','/redact-pdf','/crop-pdf','/reorder-pages','/prepare-submission'];

$url = static function (string $route, string $lang) use ($base, $languages): string {
    return htmlspecialchars($base . $languages[$lang] . $route, ENT_XML1 | ENT_COMPAT, 'UTF-8');
};

header('Content-Type: application/xml; charset=UTF-8');
echo "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
echo "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\">\n";
foreach ($routes as $route) {
    foreach (array_keys($languages) as $lang) {
        echo "  <url>\n    <loc>" . $url($route, $lang) . "</loc>\n";
        foreach (array_keys($languages) as $alternate) {
            echo "    <xhtml:link rel=\"alternate\" hreflang=\"{$alternate}\" href=\"" . $url($route, $alternate) . "\"/>\n";
        }
        echo "    <xhtml:link rel=\"alternate\" hreflang=\"x-default\" href=\"" . $url($route, $defaultLanguage) . "\"/>\n";
        echo "  </url>\n";
    }
}
echo "</urlset>\n";
