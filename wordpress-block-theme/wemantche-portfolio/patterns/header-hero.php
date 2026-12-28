<?php
/**
 * Title: En-tête portfolio (Héro verrouillé)
 * Slug: wemantche-portfolio/header-hero
 * Categories: wemantche-portfolio
 * Description: Section d'en-tête avec nom, titre, accroche, bouton principal et portrait. Mise en page verrouillée.
 */
?>
<!-- wp:group {"anchor":"en-tete","className":"wemantche-locked-section","lock":{"move":true,"remove":true},"templateLock":"contentOnly","layout":{"type":"constrained","wideSize":"1160px"},"style":{"spacing":{"padding":{"top":"var:preset|spacing|7","bottom":"var:preset|spacing|6","left":"var:preset|spacing|4","right":"var:preset|spacing|4"}}},"backgroundColor":"surface"} -->
<div id="en-tete" class="wp-block-group wemantche-locked-section has-surface-background-color has-background" style="padding-top:var(--wp--preset--spacing--7);padding-right:var(--wp--preset--spacing--4);padding-bottom:var(--wp--preset--spacing--6);padding-left:var(--wp--preset--spacing--4)">
	<!-- wp:columns {"verticalAlignment":"center","style":{"spacing":{"blockGap":{"left":"var:preset|spacing|6"}}}} -->
	<div class="wp-block-columns are-vertically-aligned-center">
		<!-- wp:column {"verticalAlignment":"center","width":"62%"} -->
		<div class="wp-block-column is-vertically-aligned-center" style="flex-basis:62%">
			<!-- wp:paragraph {"fontSize":"sm","textColor":"accent","style":{"typography":{"fontWeight":"600"}}} -->
			<p class="has-accent-color has-text-color has-sm-font-size" style="font-weight:600">Disponible pour nouvelles opportunités</p>
			<!-- /wp:paragraph -->
			<!-- wp:heading {"level":1,"fontSize":"2xl"} -->
			<h1 class="wp-block-heading has-2-xl-font-size">Prénom Nom — Designer &amp; Développeur Web</h1>
			<!-- /wp:heading -->
			<!-- wp:paragraph {"fontSize":"lg","textColor":"muted"} -->
			<p class="has-muted-color has-text-color has-lg-font-size">Je conçois des interfaces claires, rapides et faciles à maintenir pour les équipes produit et les entreprises ambitieuses.</p>
			<!-- /wp:paragraph -->
			<!-- wp:buttons -->
			<div class="wp-block-buttons">
				<!-- wp:button -->
				<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="#projets">Voir mes projets</a></div>
				<!-- /wp:button -->
				<!-- wp:button {"className":"is-style-outline"} -->
				<div class="wp-block-button is-style-outline"><a class="wp-block-button__link wp-element-button" href="#contact">Me contacter</a></div>
				<!-- /wp:button -->
			</div>
			<!-- /wp:buttons -->
		</div>
		<!-- /wp:column -->
		<!-- wp:column {"verticalAlignment":"center","width":"38%"} -->
		<div class="wp-block-column is-vertically-aligned-center" style="flex-basis:38%">
			<!-- wp:image {"sizeSlug":"large","style":{"border":{"radius":"12px"}}} -->
			<figure class="wp-block-image size-large has-custom-border"><img src="https://placehold.co/640x760/EAF2F8/0B1F33?text=Portrait" alt="Portrait professionnel" style="border-radius:12px"/></figure>
			<!-- /wp:image -->
		</div>
		<!-- /wp:column -->
	</div>
	<!-- /wp:columns -->
</div>
<!-- /wp:group -->
