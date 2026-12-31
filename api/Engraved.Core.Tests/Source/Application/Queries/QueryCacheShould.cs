using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Engraved.Core.Application.Queries;
using Engraved.Core.Domain.Users;
using FluentAssertions;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using NUnit.Framework;

namespace Engraved.Core.Tests.Application.Queries;

public class QueryCacheShould
{
  [Test]
  public void ClearCurrentUserCacheWithoutAffectingOtherUsers()
  {
    using var memoryCache = new MemoryCache(new MemoryCacheOptions());

    var queryExecutor = new FakeCacheQueryExecutor();
    var query = new FakeCacheQuery { Token = "123" };

    var userOneCache = new QueryCache(
      NullLogger<QueryCache>.Instance,
      memoryCache,
      new Lazy<IUser>(() => new User { Id = "user_one", Name = "user_one" })
    );
    var userTwoCache = new QueryCache(
      NullLogger<QueryCache>.Instance,
      memoryCache,
      new Lazy<IUser>(() => new User { Id = "user_two", Name = "user_two" })
    );

    userOneCache.Set(
      query,
      "cached-value-user-one",
      userOneCache.GetGenerationId()
    );
    userTwoCache.Set(
      query,
      "cached-value-user-two",
      userTwoCache.GetGenerationId()
    );

    userOneCache.ClearCurrentUser();

    userOneCache
      .TryGetValue(query, out string? userOneResult)
      .Should()
      .BeFalse();
    userOneResult.Should().BeNull();

    userTwoCache
      .TryGetValue(query, out string? userTwoResult)
      .Should()
      .BeTrue();
    userTwoResult.Should().Be("cached-value-user-two");
  }

  [Test]
  public void IgnoreValueCachedWithAGenerationThatWasInvalidatedDuringTheQuery()
  {
    using var memoryCache = new MemoryCache(new MemoryCacheOptions());

    var queryExecutor = new FakeCacheQueryExecutor();
    var query = new FakeCacheQuery { Token = "123" };

    var cache = new QueryCache(
      NullLogger<QueryCache>.Instance,
      memoryCache,
      new Lazy<IUser>(() => new User { Id = "user", Name = "user" })
    );

    // Simulate a query that read its data (capturing the generation), then an
    // invalidation that happened before the query wrote its result to the cache.
    var generation = cache.GetGenerationId();
    cache.Invalidate(["user"]);
    cache.Set(query, "stale-value", generation);

    cache.TryGetValue(query, out string? result).Should().BeFalse();
    result.Should().BeNull();
  }

  [Test]
  public void ReturnValueCachedWithTheCurrentGeneration()
  {
    using var memoryCache = new MemoryCache(new MemoryCacheOptions());

    var queryExecutor = new FakeCacheQueryExecutor();
    var query = new FakeCacheQuery { Token = "123" };

    var cache = new QueryCache(
      NullLogger<QueryCache>.Instance,
      memoryCache,
      new Lazy<IUser>(() => new User { Id = "user", Name = "user" })
    );

    cache.Set(query, "fresh-value", cache.GetGenerationId());

    cache.TryGetValue(query, out string? result).Should().BeTrue();
    result.Should().Be("fresh-value");
  }

  [Test]
  public void KeepResultsOfSameQueryWithDifferentParameters()
  {
    using var memoryCache = new MemoryCache(new MemoryCacheOptions());
    QueryCache cache = CreateCache(memoryCache);

    var queryA = new FakeCacheQuery { Token = "a" };
    var queryB = new FakeCacheQuery { Token = "b" };

    cache.Set(queryA, "value-a", cache.GetGenerationId());
    cache.Set(queryB, "value-b", cache.GetGenerationId());

    cache.TryGetValue(queryA, out string? resultA).Should().BeTrue();
    resultA.Should().Be("value-a");
    cache.TryGetValue(queryB, out string? resultB).Should().BeTrue();
    resultB.Should().Be("value-b");

    cache.Invalidate(["user"]);

    cache.TryGetValue(queryA, out resultA).Should().BeFalse();
    cache.TryGetValue(queryB, out resultB).Should().BeFalse();
  }

  [Test]
  public void LimitNumberOfItemsPerUser()
  {
    using var memoryCache = new MemoryCache(new MemoryCacheOptions());
    QueryCache cache = CreateCache(memoryCache);
    var bookkeepingItems = CountItemsAfterFirstSet() - 1;

    for (var i = 0; i < QueryCache.MaxItemsPerUser * 3; i++)
    {
      cache.Set(
        new FakeCacheQuery { Token = i.ToString() },
        "value",
        cache.GetGenerationId()
      );

      (memoryCache.Count - bookkeepingItems)
        .Should()
        .BeLessThanOrEqualTo(QueryCache.MaxItemsPerUser);
    }

    int CountItemsAfterFirstSet()
    {
      cache.Set(
        new FakeCacheQuery { Token = "0" },
        "value",
        cache.GetGenerationId()
      );
      return memoryCache.Count;
    }
  }

  [Test]
  public void NotLogQueryParameters()
  {
    using var memoryCache = new MemoryCache(new MemoryCacheOptions());
    var logger = new FakeLogger();
    var cache = new QueryCache(
      logger,
      memoryCache,
      new Lazy<IUser>(() => new User { Id = "user", Name = "user" })
    );
    var query = new FakeCacheQuery { Token = "private-text" };

    cache.TryGetValue(query, out string? _);
    cache.Set(query, "value", cache.GetGenerationId());
    cache.TryGetValue(query, out string? _);
    cache.Set(query, "value", cache.GetGenerationId() - 1);
    cache.TryGetValue(query, out string? _);

    logger
      .Messages.Should()
      .Equal(
        "FakeCacheQuery: Cache miss (not available)",
        "FakeCacheQuery: Cache hit",
        "FakeCacheQuery: Cache miss (stale generation)"
      );
  }

  private static QueryCache CreateCache(IMemoryCache memoryCache)
  {
    return new QueryCache(
      NullLogger<QueryCache>.Instance,
      memoryCache,
      new Lazy<IUser>(() => new User { Id = "user", Name = "user" })
    );
  }

  private class FakeLogger : ILogger<QueryCache>
  {
    public List<string> Messages { get; } = [];

    public IDisposable? BeginScope<TState>(TState state)
      where TState : notnull
    {
      return null;
    }

    public bool IsEnabled(LogLevel logLevel)
    {
      return true;
    }

    public void Log<TState>(
      LogLevel logLevel,
      EventId eventId,
      TState state,
      Exception? exception,
      Func<TState, Exception?, string> formatter
    )
    {
      Messages.Add(formatter(state, exception));
    }
  }

  private class FakeCacheQuery : IQuery
  {
    public string Token { get; set; } = string.Empty;
  }

  private class FakeCacheQueryExecutor : IQueryExecutor<string, FakeCacheQuery>
  {
    public bool DisableCache => false;

    public Task<string> Execute(FakeCacheQuery query)
    {
      return Task.FromResult("executor-value");
    }
  }
}
