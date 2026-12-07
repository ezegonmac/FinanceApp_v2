-- AUT-009 Data isolation per user.
--
-- Hand-written: the backfill has to run before the new columns become NOT NULL.
-- Existing accounts, month budgets, todos and favorite assets are assigned to
-- the first administrator (lowest id with role ADMIN). If rows exist and no
-- administrator exists, the NOT NULL step (or the favorites copy) fails and the
-- migration stops. Sign in once with the app so the administrator exists, then
-- continue. Take a database backup before running it.

-- CreateTable
CREATE TABLE `UserFavoriteAsset` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `asset_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `UserFavoriteAsset_asset_id_idx`(`asset_id`),
    UNIQUE INDEX `UserFavoriteAsset_user_id_asset_id_key`(`user_id`, `asset_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Account: add owner, backfill, require it
ALTER TABLE `Account` ADD COLUMN `user_id` INTEGER NULL;
UPDATE `Account` SET `user_id` = (SELECT MIN(`id`) FROM `User` WHERE `role` = 'ADMIN');
ALTER TABLE `Account` MODIFY `user_id` INTEGER NOT NULL;
CREATE INDEX `Account_user_id_idx` ON `Account`(`user_id`);
ALTER TABLE `Account` ADD CONSTRAINT `Account_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Todo: add owner, backfill, require it
ALTER TABLE `Todo` ADD COLUMN `user_id` INTEGER NULL;
UPDATE `Todo` SET `user_id` = (SELECT MIN(`id`) FROM `User` WHERE `role` = 'ADMIN');
ALTER TABLE `Todo` MODIFY `user_id` INTEGER NOT NULL;
CREATE INDEX `Todo_user_id_idx` ON `Todo`(`user_id`);
ALTER TABLE `Todo` ADD CONSTRAINT `Todo_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- MonthBudget: add owner, backfill, one budget per user and month
ALTER TABLE `MonthBudget` ADD COLUMN `user_id` INTEGER NULL;
UPDATE `MonthBudget` SET `user_id` = (SELECT MIN(`id`) FROM `User` WHERE `role` = 'ADMIN');
ALTER TABLE `MonthBudget` MODIFY `user_id` INTEGER NOT NULL;
-- The month foreign key needs an index, so add the plain one before dropping the unique one.
CREATE INDEX `MonthBudget_month_id_idx` ON `MonthBudget`(`month_id`);
ALTER TABLE `MonthBudget` DROP FOREIGN KEY `MonthBudget_month_id_fkey`;
DROP INDEX `MonthBudget_month_id_key` ON `MonthBudget`;
ALTER TABLE `MonthBudget` ADD CONSTRAINT `MonthBudget_month_id_fkey` FOREIGN KEY (`month_id`) REFERENCES `Month`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX `MonthBudget_user_id_month_id_key` ON `MonthBudget`(`user_id`, `month_id`);
ALTER TABLE `MonthBudget` ADD CONSTRAINT `MonthBudget_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Favorites: copy the shared flag to the first administrator, then drop it
ALTER TABLE `UserFavoriteAsset` ADD CONSTRAINT `UserFavoriteAsset_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `UserFavoriteAsset` ADD CONSTRAINT `UserFavoriteAsset_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `Asset`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
INSERT INTO `UserFavoriteAsset` (`user_id`, `asset_id`)
SELECT (SELECT MIN(`id`) FROM `User` WHERE `role` = 'ADMIN'), `id` FROM `Asset` WHERE `is_favorite` = 1;
ALTER TABLE `Asset` DROP COLUMN `is_favorite`;
