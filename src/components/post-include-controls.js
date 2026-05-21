/**
 * WordPress dependencies
 */
import { BaseControl, FormTokenField } from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { useEffect, useState } from '@wordpress/element';
import { decodeEntities } from '@wordpress/html-entities';
import { __ } from '@wordpress/i18n';

/**
 * Generates a post include control component.
 *
 *@return {Element} PostIncludeControls
 */

export const PostIncludeControls = ( {
	attributes,
	setAttributes,
	allowedControls,
} ) => {
	const {
		query: {
			include_posts: includePosts = [],
			postType,
			multiple_posts: multiplePosts = [],
			exclude_current: excludeCurrent = 0,
		} = {},
	} = attributes;
	const [ searchArg, setSearchArg ] = useState( '' );
	const [ multiplePostsState, setMultiplePostsState ] =
		useState( multiplePosts );

	const posts = useSelect(
		( select ) => {
			const { getEntityRecords } = select( 'core' );

			return [ ...multiplePosts, postType ].reduce(
				( totalRecords, currentPostType ) => {
					const records = getEntityRecords(
						'postType',
						currentPostType,
						{
							per_page: 10,
							search: searchArg,
							exclude: excludeCurrent ? [ excludeCurrent ] : [],
						}
					);
					return [ ...totalRecords, ...( records || [] ) ];
				},
				[]
			);
		},
		[ postType, multiplePosts, excludeCurrent, searchArg ]
	);

	/**
	 * Fetch titles for already-selected posts so FormTokenField can display
	 * them without storing titles in the block attribute (and thus the REST URL).
	 */
	const selectedPosts = useSelect(
		( select ) => {
			const ids = includePosts
				.map( ( p ) => p.id )
				.filter( Boolean );
			if ( ! ids.length ) {
				return [];
			}
			const { getEntityRecords } = select( 'core' );
			return [ ...multiplePosts, postType ].reduce(
				( acc, currentPostType ) => {
					const records = getEntityRecords(
						'postType',
						currentPostType,
						{
							include: ids,
							per_page: ids.length,
							_fields: 'id,title',
						}
					);
					return [ ...acc, ...( records || [] ) ];
				},
				[]
			);
		},
		[ includePosts, postType, multiplePosts ]
	);

	/**
	 * This useEffect hook is triggered whenever the multiplePosts variable changes.
	 * It checks if the value of multiplePosts is different from the value of multiplePostsState.
	 * If the condition is true, it updates the query attribute using the setAttributes function, setting include_posts to an empty array.
	 */
	useEffect( () => {
		if (
			JSON.stringify( multiplePosts ) !==
			JSON.stringify( multiplePostsState )
		) {
			setAttributes( {
				query: {
					...attributes.query,
					include_posts: [],
				},
			} );
			setMultiplePostsState( multiplePosts );
		}
	}, [ multiplePosts ] );

	// If the control is not allowed, return null.``
	if ( ! allowedControls.includes( 'include_posts' ) ) {
		return null;
	}

	/**
	 * Resolves a post title string to a plain {id} object for storage.
	 * Only the id is stored — titles are fetched on demand to keep them
	 * out of the REST API request URL.
	 *
	 * @param {string} postTitle - The title of the post.
	 * @return {Object|null} An object containing only the ID of the post.
	 */
	const getPostId = ( postTitle ) => {
		const foundPost =
			selectedPosts.find(
				( post ) =>
					decodeEntities( post.title.rendered ) === postTitle
			) ||
			posts.find(
				( post ) =>
					decodeEntities( post.title.rendered.trim() ) === postTitle
			);

		return foundPost ? { id: foundPost.id } : null;
	};

	if ( ! posts ) {
		return <div>{ __( 'Loading…', 'advanced-query-loop' ) }</div>;
	}

	// If the first post in the posts array does not have a title, don't render the component.
	if ( posts.length > 0 && ! posts[ 0 ].title ) {
		return null;
	}

	return (
		<>
			<h2> { __( 'Include Posts', 'advanced-query-loop' ) }</h2>
			<BaseControl
				help={ __(
					'Start typing to search for a post title or manually enter one.',
					'advanced-query-loop'
				) }
				__nextHasNoMarginBottom
			>
				<FormTokenField
					label={ __( 'Posts', 'advanced-query-loop' ) }
					value={ includePosts.map( ( item ) => {
						const found = selectedPosts.find(
							( p ) => p.id === item.id
						);
						return found
							? decodeEntities( found.title.rendered )
							: String( item.id );
					} ) }
					suggestions={ posts.map( ( post ) =>
						decodeEntities( post?.title?.rendered || '' )
					) }
					onInputChange={ ( searchPost ) =>
						setSearchArg( searchPost )
					}
					onChange={ ( titles ) => {
						setAttributes( {
							query: {
								...attributes.query,
								include_posts:
									titles
										.map( ( title ) => getPostId( title ) )
										.filter( Boolean ) || [],
							},
						} );
						setSearchArg( '' );
					} }
					__experimentalExpandOnFocus
					__experimentalShowHowTo={ false }
					__nextHasNoMarginBottom
				/>
			</BaseControl>
		</>
	);
};
