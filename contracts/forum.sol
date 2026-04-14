// SPDX-License-Identifier: MIT
pragma solidity >=0.8.2 <0.9.0;

contract Forum {
    error NotOwner(address from);
    error NotAuthor(address from);
    error PostNotFound(uint256 postId);

    event PostCreated(uint256 indexed postId, address indexed author, uint256 created_at);
    event PostDeleted(uint256 indexed postId, address indexed author, uint256 deleted_at);
    event PostLikeToggled(uint256 indexed postId, address indexed user, bool liked, uint256 totalLikes);
    event PostsCleared(uint256 indexed timestamp, uint256 post_count);

    struct Post {
        uint256 id;
        string message;
        address author;
        uint256 created_at;
        uint256 likeCount;
    }

    address public owner;
    uint256 private nextPostId;
    Post[] private posts;
    mapping(uint256 => mapping(address => bool)) private postLikes;

    constructor() {
        owner = msg.sender;
    }

    function clear_posts() external {
        if (owner != msg.sender) {
            revert NotOwner(msg.sender);
        }

        uint256 posts_q = posts.length;
        delete posts;
        emit PostsCleared(block.timestamp, posts_q);
    }

    function create_post(string calldata message) external {
        posts.push(
            Post({
                id: nextPostId,
                message: message,
                author: msg.sender,
                created_at: block.timestamp,
                likeCount: 0
            })
        );

        emit PostCreated(nextPostId, msg.sender, block.timestamp);
        nextPostId++;
    }

    function delete_post(uint256 postId) external {
        uint256 index = _findPostIndex(postId);
        Post memory post = posts[index];

        if (post.author != msg.sender) {
            revert NotAuthor(msg.sender);
        }

        uint256 lastIndex = posts.length - 1;
        if (index != lastIndex) {
            posts[index] = posts[lastIndex];
        }
        posts.pop();

        emit PostDeleted(postId, msg.sender, block.timestamp);
    }

    function toggle_like(uint256 postId) external {
        uint256 index = _findPostIndex(postId);
        Post storage post = posts[index];

        bool liked = postLikes[postId][msg.sender];
        if (liked) {
            postLikes[postId][msg.sender] = false;
            post.likeCount -= 1;
            emit PostLikeToggled(postId, msg.sender, false, post.likeCount);
        } else {
            postLikes[postId][msg.sender] = true;
            post.likeCount += 1;
            emit PostLikeToggled(postId, msg.sender, true, post.likeCount);
        }
    }

    function is_post_liked_by(uint256 postId, address user) external view returns (bool) {
        _findPostIndex(postId);
        return postLikes[postId][user];
    }

    function get_posts() external view returns (Post[] memory) {
        return posts;
    }

    function get_posts_by_author(address author) external view returns (Post[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < posts.length; i++) {
            if (posts[i].author == author) {
                count++;
            }
        }

        Post[] memory authorPosts = new Post[](count);
        uint256 currentIndex = 0;

        for (uint256 i = 0; i < posts.length; i++) {
            if (posts[i].author == author) {
                authorPosts[currentIndex] = posts[i];
                currentIndex++;
            }
        }

        return authorPosts;
    }

    function get_post(uint256 postId) external view returns (Post memory) {
        return posts[_findPostIndex(postId)];
    }

    function _findPostIndex(uint256 postId) internal view returns (uint256) {
        for (uint256 i = 0; i < posts.length; i++) {
            if (posts[i].id == postId) {
                return i;
            }
        }

        revert PostNotFound(postId);
    }
}
